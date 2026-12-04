import { error, json } from './http.js';
import { extractProduct, shopifyProduct } from './productMetadata.js';
import { retailerFor, retailerRedirect, variantQuery } from './retailers.js';

const HTML_LIMIT = 896 * 1024;
const SHOPIFY_LIMIT = 128 * 1024;
const REDIRECT_LIMIT = 2;
const DEADLINE_MS = 9_000;
const CACHE_VERSION = 'metadata-v2:';
const failed = (code, message) => ({ code, error: message + ' You can enter the details manually.' });

export function lookupUrl(input) {
  return retailerFor(input).url?.href ?? null;
}

async function readPrefix(response, budget) {
  const reader = response.body?.getReader();
  if (!reader) return { markup: '', limited: false };
  const decoder = new TextDecoder();
  const chunks = [];
  let used = 0;
  try {
    while (used < budget) {
      const { value, done } = await reader.read();
      if (done) break;
      const part = value.subarray(0, budget - used);
      used += part.byteLength;
      chunks.push(decoder.decode(part, { stream: true }));
    }
    return { markup: chunks.join('') + decoder.decode(), limited: used >= budget };
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function discard(response) {
  void response.body?.cancel().catch(() => {});
}

function accessRestricted(response) {
  return [401, 403, 429, 451].includes(response.status) ||
    response.headers.get('cf-mitigated') === 'challenge' ||
    /^(?:challenge|captcha)$/i.test(response.headers.get('x-amzn-waf-action') ?? '');
}

async function fetchPage(initial, store, signal) {
  let url = initial;
  for (let hop = 0; hop <= REDIRECT_LIMIT; hop++) {
    const response = await fetch(url.href, {
      headers: { accept: 'text/html, application/xhtml+xml' },
      redirect: 'manual',
      signal,
    });
    if (accessRestricted(response)) {
      discard(response);
      return failed('retailer_restricted', 'The retailer restricted automatic access (HTTP ' + response.status + ').');
    }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const next = retailerRedirect(response.headers.get('location'), url, initial, store);
      discard(response);
      if (!next || next.href === url.href || hop === REDIRECT_LIMIT) {
        return failed('redirect_blocked', 'The product link redirected to an unsupported destination. Try the final product URL from your browser.');
      }
      url = next;
      continue;
    }
    if (!response.ok || response.redirected) {
      discard(response);
      return failed('retailer_http', 'The retailer page could not be loaded (HTTP ' + response.status + ').');
    }
    if (!/^(text\/html|application\/xhtml\+xml)(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
      discard(response);
      return failed('unexpected_response', 'The retailer did not return an HTML product page.');
    }
    const budget = store.htmlLimit ?? (store.shopify ? 384 * 1024 : HTML_LIMIT);
    return { url, ...await readPrefix(response, budget) };
  }
  return failed('redirect_blocked', 'The product link redirected too many times.');
}

async function fetchShopify(url, signal, currency) {
  const endpoint = new URL(url.href);
  endpoint.pathname = endpoint.pathname.replace(/\/$/, '') + '.js';
  for (const key of [...endpoint.searchParams.keys()]) {
    if (!/^(country|currency|locale|market)$/i.test(key)) endpoint.searchParams.delete(key);
  }
  try {
    const response = await fetch(endpoint.href, {
      headers: { accept: 'application/json' }, redirect: 'manual', signal,
    });
    if (!response.ok || response.redirected || accessRestricted(response) ||
        !/^(?:application\/(?:json|javascript)|text\/javascript)(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
      discard(response);
      return null;
    }
    const { markup, limited } = await readPrefix(response, SHOPIFY_LIMIT);
    // Some storefronts use a JavaScript content type for this documented JSON route.
    return limited ? null : shopifyProduct(JSON.parse(markup), url, currency);
  } catch {
    // Keep any usable page metadata if the optional endpoint is unavailable.
    return null;
  }
}

function lookupResult(details, limited) {
  const { name, image_url, price, original_price, currency, availability, variant } = details;
  if (!name && !image_url && price == null && !availability && !variant) {
    if (details.malformed) return failed('parse_failure', 'Product metadata was present but could not be read.');
    if (limited) return failed('metadata_limit', 'No product details were found within the page download limit.');
    return failed('missing_metadata', 'The page did not contain readable product metadata.');
  }
  let diagnostic;
  if (details.variantUnverified) {
    diagnostic = { code: 'ambiguous_variant', message: 'Some details loaded. The selected variant could not be verified. Check the variant and price manually.' };
  } else if (details.ambiguous) {
    diagnostic = { code: 'ambiguous_price', message: 'Some details loaded. The page lists conflicting prices or offers. Check the price manually.' };
  } else if (!name || !image_url || price == null) {
    diagnostic = { code: 'partial', message: 'Some details loaded. Review the missing fields before saving.' };
  }
  return { name, image_url, price, original_price, currency, availability, variant,
    ...(price != null && currency ? { checked_at: new Date().toISOString() } : {}),
    ...(diagnostic ? { diagnostic } : {}),
  };
}

export async function fetchProduct(initial, store) {
  const signal = AbortSignal.timeout(DEADLINE_MS);
  let page;
  try {
    page = await fetchPage(initial, store, signal);
  } catch (failure) {
    return signal.aborted || failure?.name === 'TimeoutError' || failure?.name === 'AbortError'
      ? failed('timeout', 'The retailer took too long to respond.')
      : failed('network_error', 'The retailer could not be reached.');
  }
  if (page.error) return page;

  let details;
  try {
    details = extractProduct(page.markup, page.url.href, store);
  } catch {
    return failed('parse_failure', 'Product metadata was present but could not be read.');
  }
  if (details.restricted) return failed('retailer_restricted', 'The retailer returned an access verification page.');

  if (store.shopify) {
    const selected = variantQuery(page.url).length > 0;
    const listing = await fetchShopify(page.url, signal, details.storefrontCurrency);
    if (listing) {
      const useOffer = listing.price != null || listing.ambiguous || listing.variantUnverified || selected;
      details = {
        ...details,
        name: listing.name || details.name,
        image_url: selected ? (listing.image_url || details.image_url) : (details.image_url || listing.image_url),
        ...(useOffer ? {
          price: listing.price ?? null, currency: listing.currency || '', original_price: listing.original_price ?? null,
          availability: listing.availability || '', variant: listing.variant || '',
          ambiguous: listing.ambiguous, variantUnverified: listing.variantUnverified,
        } : {}),
      };
    } else if (!selected) {
      // A Shopify page can expose a default price before its variant data.
      // Without the complete listing we cannot confirm which option is priced.
      details = { ...details, price: null, currency: '', original_price: null, availability: '', ambiguous: true };
    }
  }
  return lookupResult(details, page.limited);
}

async function spendLookup(db, now) {
  const counters = [['minute', Math.floor(now / 60), 24], ['day', Math.floor(now / 86400), 200]];
  const result = await db.batch(counters.map(([scope, start, limit]) => db.prepare(
    'INSERT INTO product_lookup_budget VALUES(?,?,1) ON CONFLICT(scope) DO UPDATE SET ' +
    'count=CASE WHEN interval_start=excluded.interval_start THEN MIN(count+1,?) ELSE 1 END,' +
    'interval_start=excluded.interval_start RETURNING count',
  ).bind(scope, start, limit + 1)));
  if (result.some(({ results }, index) => results[0].count > counters[index][2])) {
    error(429, 'Product lookup limit reached. Try again later or enter the details manually.');
  }
}

export async function productLookup(db, input) {
  const { url, store, blocked } = retailerFor(input);
  if (!url) {
    if (blocked) error(422, blocked + ' auto-fill needs approved access. You can enter the details manually.', 'unsupported_retailer');
    const message = store ? 'Use a direct product page from ' + store.name + '.' :
      'Automatic lookup needs a direct HTTPS product link from a reviewed retailer.';
    error(422, message + ' You can enter the details manually.', 'unsupported_retailer');
  }
  const key = CACHE_VERSION + url.href;
  const now = Math.floor(Date.now() / 1000);
  const cached = await db.prepare('SELECT result FROM product_lookup_cache WHERE url=? AND expires_at>?').bind(key, now).first();
  if (cached) return JSON.parse(cached.result);
  await spendLookup(db, now);
  const result = await fetchProduct(url, store);
  const lifetime = result.error ? (result.code === 'retailer_restricted' ? 120 : 45) : 300;
  await db.batch([
    db.prepare('DELETE FROM product_lookup_cache WHERE expires_at < ?').bind(now - 86400),
    db.prepare('INSERT INTO product_lookup_cache VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET result=excluded.result,expires_at=excluded.expires_at')
      .bind(key, JSON.stringify(result), now + lifetime),
  ]);
  return result;
}

export async function confirmedPriceCheck(db, url, checkedAt, variant) {
  const normalized = lookupUrl(url);
  if (!normalized || typeof checkedAt !== 'string') return null;
  const { results } = await db.prepare('SELECT result FROM product_lookup_cache WHERE url IN (?,?)')
    .bind(CACHE_VERSION + normalized, normalized).all();
  return results.some(({ result }) => {
    const metadata = JSON.parse(result);
    return metadata.checked_at === checkedAt && (metadata.variant || '') === variant;
  }) ? checkedAt : null;
}

export async function refreshItemPrice(db, id) {
  const item = await db.prepare('SELECT * FROM wishlist_items WHERE id=?').bind(id).first();
  if (!item) error(404, 'This item was already removed.');
  if (!item.price_refresh_enabled) error(409, 'This item keeps a manual price.');
  const product = await productLookup(db, item.product_url);
  if (!product.checked_at) {
    error(422, product.error ?? product.diagnostic?.message ?? 'The retailer did not provide a clear price and currency.',
      product.code ?? product.diagnostic?.code);
  }
  if (item.variant && item.variant.toLowerCase() !== product.variant?.toLowerCase()) {
    error(422, 'The retailer price could not be confirmed for the saved variant. Review its link and price manually.', 'ambiguous_variant');
  }
  if (item.original_price !== null && item.currency !== product.currency) {
    error(422, 'The retailer returned a different currency. Review the current and original prices manually.', 'currency_changed');
  }
  if (item.price_checked_at === product.checked_at && item.price === product.price && item.currency === product.currency) {
    return json({ price: item.price, currency: item.currency, price_checked_at: item.price_checked_at });
  }
  const changed = await db.prepare(
    'UPDATE wishlist_items SET price=?,currency=?,price_checked_at=?,updated_at=strftime(\'%Y-%m-%dT%H:%M:%fZ\',\'now\') ' +
    'WHERE id=? AND updated_at=? AND product_url=? AND price_refresh_enabled=1 RETURNING price,currency,price_checked_at',
  ).bind(product.price, product.currency, product.checked_at, id, item.updated_at, item.product_url).first();
  if (!changed) error(409, 'This item changed during the check. Reopen the item and try again.');
  return json(changed);
}
