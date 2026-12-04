import { safeUrl } from '../shared/config.js';
import { error, json } from './http.js';

// Exact, retailer-operated hosts only. Never fetch links found in metadata.
const retailers = new Set([
  'www.apple.com', 'www.bestbuy.ca', 'www.ikea.com', 'www.lego.com',
  'www.indigo.ca', 'www.simons.ca', 'www.uniqlo.com',
]);
const HTML_LIMIT = 256 * 1024;
const RECORD_LIMIT = 96;
const CACHE_SECONDS = 300;
const UNAVAILABLE = 'This retailer did not provide product details. You can enter them manually.';
const stockLabels = {
  InStock: 'In stock', OutOfStock: 'Out of stock', BackOrder: 'Backorder',
  PreOrder: 'Preorder', PreSale: 'Presale', LimitedAvailability: 'Limited availability',
  SoldOut: 'Sold out', Discontinued: 'Discontinued', OnlineOnly: 'Online only', InStoreOnly: 'In store only',
};

export function lookupUrl(input) {
  const normalized = safeUrl(typeof input === 'string' ? input.trim() : '');
  if (!normalized) return null;
  const url = new URL(normalized);
  if (url.protocol !== 'https:' || url.port || !retailers.has(url.hostname)) return null;
  url.hash = '';
  return url.href;
}

function nodes(value) {
  return Array.isArray(value) ? value : value && typeof value === 'object' ? [value] : [];
}

function schemaType(value) {
  return typeof value === 'string' ? value.split(/[\/#]/).at(-1) : '';
}

function hasType(record, name) {
  const types = Array.isArray(record?.['@type']) ? record['@type'] : [record?.['@type']];
  return types.some((type) => schemaType(type) === name);
}

function imageFrom(image, source) {
  const entry = Array.isArray(image) ? image[0] : image;
  const link = typeof entry === 'string' ? entry : entry?.contentUrl ?? entry?.url;
  if (typeof link !== 'string' || !link.trim()) return '';
  try { return safeUrl(new URL(link, source).href); }
  catch { return ''; }
}

function offerDetails(offer) {
  const specification = nodes(offer.priceSpecification)[0] ?? {};
  const amount = offer.price ?? specification.price;
  const currency = String(offer.priceCurrency ?? specification.priceCurrency ?? '').toUpperCase();
  const price = (typeof amount === 'number' || typeof amount === 'string') &&
    /^\d{1,8}(?:\.\d{1,2})?$/.test(String(amount).trim()) && Number(amount) <= 10_000_000
    ? Math.round(Number(amount) * 100) : null;
  return {
    price: /^[A-Z]{3}$/.test(currency) ? price : null,
    currency: /^[A-Z]{3}$/.test(currency) ? currency : '',
    availability: Object.hasOwn(stockLabels, schemaType(offer.availability)) ? stockLabels[schemaType(offer.availability)] : '',
  };
}

export function extractProduct(markup, source) {
  const records = [];
  let scripts = 0;
  const scriptPattern = /<script\b([^>]{0,1024})>([\s\S]*?)<\/script\s*>/gi;
  for (const [, attributes, content] of markup.matchAll(scriptPattern)) {
    if (!/(?:^|\s)type\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json(?=\s|$))/i.test(attributes)) continue;
    if (++scripts > 12) break;
    try { records.push(...nodes(JSON.parse(content)).slice(0, RECORD_LIMIT - records.length)); }
    catch { /* An invalid block does not invalidate the other structured data. */ }
    if (records.length >= RECORD_LIMIT) break;
  }
  for (let index = 0; index < records.length && records.length < RECORD_LIMIT; index++) {
    records.push(...nodes(records[index]?.['@graph']).slice(0, RECORD_LIMIT - records.length));
  }
  const products = records.filter((record) => hasType(record, 'Product'));
  const product = products.find((record) => record.url === source || record.mainEntityOfPage === source) ?? products[0];
  if (!product) return null;
  const offers = nodes(product.offers).slice(0, 16).map((offer) => {
    if (offer?.['@id'] && offer.price == null && !offer.priceSpecification) {
      offer = records.find((record) => record?.['@id'] === offer['@id'] && record !== offer) ?? offer;
    }
    return offer && !hasType(offer, 'AggregateOffer') ? offerDetails(offer) : null;
  }).filter(Boolean);
  // Multiple offers for different variants are ambiguous unless the exposed prices agree.
  const priced = offers.filter((offer) => offer.price !== null);
  const first = priced[0];
  const consistent = first && priced.every((offer) => offer.price === first.price && offer.currency === first.currency);
  const availability = offers[0]?.availability ?? '';
  return {
    name: typeof product.name === 'string' ? product.name.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 140) : '',
    image_url: imageFrom(product.image, source),
    price: consistent ? first.price : null,
    currency: consistent ? first.currency : '',
    availability: offers.every((offer) => offer.availability === availability) ? availability : '',
  };
}

async function pagePrefix(response) {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  const chunks = [];
  let length = 0;
  try {
    while (length < HTML_LIMIT) {
      const { value, done } = await reader.read();
      if (done) break;
      const part = value.subarray(0, HTML_LIMIT - length);
      length += part.byteLength;
      chunks.push(decoder.decode(part, { stream: true }));
    }
    return chunks.join('') + decoder.decode();
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function fetchProduct(url) {
  try {
    const response = await fetch(url, {
      headers: { accept: 'text/html, application/xhtml+xml' },
      redirect: 'error',
      signal: AbortSignal.timeout(6_000),
    });
    const htmlType = /^(text\/html|application\/xhtml\+xml)(?:\s*;|$)/i;
    if (!response.ok || response.redirected || !htmlType.test(response.headers.get('content-type') ?? '')) {
      void response.body?.cancel().catch(() => {});
      return { error: UNAVAILABLE };
    }
    const data = extractProduct(await pagePrefix(response), url);
    if (!data || (!data.name && !data.image_url && data.price === null && !data.availability)) return { error: UNAVAILABLE };
    return { ...data, ...(data.price === null ? {} : { checked_at: new Date().toISOString() }) };
  } catch {
    return { error: UNAVAILABLE };
  }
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
  const url = lookupUrl(input);
  if (!url) error(422, 'Automatic lookup needs a direct HTTPS link from a supported retailer. You can enter the details manually.');
  const now = Math.floor(Date.now() / 1000);
  const cached = await db.prepare('SELECT result FROM product_lookup_cache WHERE url=? AND expires_at>?').bind(url, now).first();
  if (cached) return JSON.parse(cached.result);
  await spendLookup(db, now);
  const result = await fetchProduct(url);
  await db.batch([
    db.prepare('DELETE FROM product_lookup_cache WHERE expires_at < ?').bind(now - 86400),
    db.prepare('INSERT INTO product_lookup_cache VALUES(?,?,?) ON CONFLICT(url) DO UPDATE SET result=excluded.result,expires_at=excluded.expires_at')
      .bind(url, JSON.stringify(result), now + CACHE_SECONDS),
  ]);
  return result;
}

export async function confirmedPriceCheck(db, url, checkedAt) {
  const normalized = lookupUrl(url);
  if (!normalized || typeof checkedAt !== 'string') return null;
  const cached = await db.prepare('SELECT result FROM product_lookup_cache WHERE url=?').bind(normalized).first();
  return cached && JSON.parse(cached.result).checked_at === checkedAt ? checkedAt : null;
}

export async function refreshItemPrice(db, id) {
  const item = await db.prepare('SELECT * FROM wishlist_items WHERE id=?').bind(id).first();
  if (!item) error(404, 'This item was already removed.');
  if (!item.price_refresh_enabled) error(409, 'This item keeps a manual price.');
  const product = await productLookup(db, item.product_url);
  if (!product.checked_at) error(422, product.error ?? 'The retailer did not provide a clear price and currency.');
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
