import { safeUrl } from '../shared/config.js';
import { variantQuery } from './retailers.js';
import { decodeMarkup, scanMarkup } from './productMarkup.js';

const labels = {
  instock: 'In stock', outofstock: 'Out of stock', backorder: 'Backorder',
  preorder: 'Preorder', presale: 'Presale', limitedavailability: 'Limited availability',
  soldout: 'Sold out', discontinued: 'Discontinued', onlineonly: 'Online only', instoreonly: 'In store only',
};

export function metadataText(value, limit) {
  return typeof value === 'string' ? decodeMarkup(value).replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, limit) : '';
}

function array(value) {
  return (Array.isArray(value) ? value : [value]).filter((entry) => entry && typeof entry === 'object');
}

function schemaName(value) {
  return typeof value === 'string' ? value.split(/[\/#]/).at(-1) : '';
}

function schemaIs(value, type) {
  return [value?.['@type']].flat().some((name) => schemaName(name).toLowerCase() === type.toLowerCase());
}

function amount(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const text = String(value).trim();
  if (!/^\d{1,8}(?:[.,]\d{1,2})?$/.test(text)) return null;
  const number = Number(text.replace(',', '.'));
  return number <= 10_000_000 ? Math.round(number * 100) : null;
}

function currency(value) {
  const code = metadataText(value, 12).toUpperCase();
  return /^[A-Z]{3}$/.test(code) && !['XXX', 'XTS'].includes(code) ? code : '';
}

function stock(value) {
  const key = schemaName(value).trim().toLowerCase().replace(/[\s_-]/g, '');
  return Object.hasOwn(labels, key) ? labels[key] : '';
}

function externalImage(value, source) {
  for (const entry of [value].flat().slice(0, 6)) {
    const path = typeof entry === 'string' ? entry : entry?.contentUrl ?? entry?.url;
    if (typeof path !== 'string' || !path.trim()) continue;
    try {
      const url = new URL(decodeMarkup(path), source);
      if (url.protocol === 'https:' && !url.port && url.hostname.includes('.') &&
          !/^(?:\d+\.)+\d+$|(?:^|\.)(?:localhost|local|internal|invalid|test)\.?$/i.test(url.hostname)) {
        const href = safeUrl(url.href);
        if (href) return href;
      }
    } catch { /* Try the next declared image. */ }
  }
  return '';
}

function keyForUrl(value, source) {
  if (typeof value !== 'string') return '';
  try {
    const link = new URL(value, source);
    return link.hostname.replace(/^www\./, '') + link.pathname.replace(/\/$/, '');
  } catch { return ''; }
}

function recordLink(record) {
  const page = record?.mainEntityOfPage;
  return record?.url || page?.['@id'] || page || record?.['@id'];
}

function recordOnPage(record, source) {
  const href = recordLink(record);
  return href && keyForUrl(href, source) === keyForUrl(source.href, source);
}

function selectedRecord(record, selector, source) {
  if (!selector.length || !record) return false;
  let link;
  try { if (recordLink(record)) link = new URL(recordLink(record), source); }
  catch { /* Match explicitly declared SKU or option fields below. */ }
  if (link && keyForUrl(link.href, source) !== keyForUrl(source.href, source)) return false;
  const linkVariant = link ? variantQuery(link) : [];
  const identifiers = [record.sku, record.productID, record.productId, record.variantId, record.mpn, record.id]
    .map((value) => String(value ?? '').toLowerCase());
  return selector.every(([key, value]) => {
    if (linkVariant.some(([option, selection]) => option === key && selection === value)) return true;
    if (/^(variant|variantid|sku|skuid|pid|style|modelcode)$/.test(key)) return identifiers.includes(value);
    return String(record[key === 'colour' ? 'color' : key] ?? '').toLowerCase() === value;
  });
}

function variantName(record, selected) {
  const title = metadataText(record?.variantTitle, 120);
  if (title) return title;
  const attributes = [record?.color, record?.size, record?.material, record?.pattern]
    .map((value) => metadataText(value, 40)).filter(Boolean);
  return attributes.join(' / ').slice(0, 120) || (selected ? metadataText(record?.name, 120) : '');
}

function listPriceType(value) {
  return /^(originalprice|listprice|regularprice|strikethroughprice|msrp|srp)$/i.test(schemaName(value));
}

function offerFields(offer = {}, fallbackCurrency = '') {
  const specifications = array(offer.priceSpecification).slice(0, 12);
  const current = specifications.find((entry) => !listPriceType(entry.priceType) && amount(entry.price) !== null);
  const price = amount(offer.price ?? current?.price);
  const code = currency(offer.priceCurrency ?? current?.priceCurrency) || fallbackCurrency;
  const list = specifications.find((entry) => listPriceType(entry.priceType) && currency(entry.priceCurrency) === code);
  const originalCode = currency(offer.originalPriceCurrency) || code;
  const original = originalCode === code ? amount(offer.originalPrice ?? offer.compareAtPrice ?? list?.price) : null;
  return {
    price: code ? price : null, currency: code, availability: stock(offer.availability),
    original_price: code && price !== null && original > price ? original : null,
  };
}

function samePrice(entries) {
  if (!entries.length) return {};
  const first = entries[0];
  const complete = entries.every((entry) => entry.price !== null && entry.price === first.price && entry.currency === first.currency);
  return {
    price: complete ? first.price : null,
    currency: complete ? first.currency : '',
    original_price: complete && entries.every((entry) => entry.original_price === first.original_price) ? first.original_price : null,
    availability: entries.every((entry) => entry.availability === first.availability) ? first.availability : '',
  };
}

function readOffer(record, byId, source, selector) {
  const raw = array(record?.offers).slice(0, 24).map((offer) => byId.get(offer?.['@id']) ?? offer);
  const candidates = raw.filter((entry) => !schemaIs(entry, 'AggregateOffer'));
  const exact = selector.length ? candidates.filter((entry) => selectedRecord(entry, selector, source) ||
    selectedRecord(entry.itemOffered, selector, source)) : [];
  const associated = exact.length ? exact : candidates.filter((entry) => {
    const link = recordLink(entry);
    if (!link) return true;
    if (!recordOnPage(entry, source)) return false;
    const choices = variantQuery(new URL(link, source));
    return selector.every(([key, value]) => !choices.some(([option, selection]) => option === key && selection !== value));
  });
  const shared = samePrice(associated.map((entry) => offerFields(entry, currency(record?.priceCurrency))));
  return {
    ...shared,
    ambiguous: (raw.length > 0 && !associated.length) || (candidates.length > 1 && shared.price === null),
  };
}

function structuredRecords(records) {
  const output = [];
  const seen = new Set();
  const append = (item) => {
    if (!item || typeof item !== 'object' || output.length >= 96 || seen.has(item)) return;
    seen.add(item);
    output.push(item);
  };
  records.slice(0, 48).forEach(append);
  for (let index = 0; index < output.length && output.length < 96; index++) {
    const entry = output[index];
    for (const key of ['@graph', 'mainEntity', 'hasVariant']) array(entry[key]).slice(0, 48).forEach(append);
  }
  return output;
}

function structuredProduct(records, source, selector) {
  const graph = structuredRecords(records);
  const byId = new Map(graph.filter((record) => typeof record['@id'] === 'string' && Object.keys(record).length > 1)
    .map((record) => [record['@id'], record]));
  const products = graph.filter((record) => schemaIs(record, 'Product'));
  const groups = graph.filter((record) => schemaIs(record, 'ProductGroup'));
  const group = groups.find((record) => recordOnPage(record, source)) ?? (groups.length === 1 ? groups[0] : null);
  const explicit = products.filter((record) => selectedRecord(record, selector, source));
  const page = products.filter((record) => recordOnPage(record, source));
  const root = page.length === 1 ? page[0] : (products.length === 1 && !recordLink(products[0]) ? products[0] : null);
  const exactOffer = root && array(root.offers).some((offer) => selectedRecord(offer, selector, source) ||
    selectedRecord(offer.itemOffered, selector, source));
  const product = explicit.length === 1 ? explicit[0] : root;
  const base = product ?? group;
  if (!base) return { ambiguous: products.length > 1, variantUnverified: selector.length > 0 };
  const variants = array(group?.hasVariant).slice(0, 48).map((entry) => byId.get(entry['@id']) ?? entry);
  const resolved = explicit.length === 1 || Boolean(exactOffer);
  const offer = !selector.length && variants.length > 1 ? samePrice(variants.map((entry) => {
    const current = readOffer(entry, byId, source, []);
    return { ...current, price: current.price ?? null };
  })) : readOffer(product, byId, source, selector);
  const variantUnverified = selector.length > 0 && !resolved;
  return {
    name: metadataText(base.name, 140), image_url: externalImage(base.image ?? group?.image, source),
    ...offer, variant: resolved || !selector.length && variants.length < 2 ? variantName(product, resolved) : '',
    variantUnverified, variantResolved: resolved,
    ambiguous: Boolean(offer.ambiguous || explicit.length > 1 || !selector.length && variants.length > 1 && offer.price === null),
  };
}

function headProduct(found, source, selector, openGraphIdentity) {
  const meta = found.meta;
  const declaredUrl = meta['og:url'] || found.canonical;
  const samePage = !declaredUrl || keyForUrl(declaredUrl, source) === keyForUrl(source.href, source);
  const productPage = meta['og:type']?.toLowerCase() === 'product' ||
    Object.keys(meta).some((key) => /^(?:product:(?:price|availability)|og:price):?/.test(key));
  if (!samePage || (!productPage && (!openGraphIdentity || !declaredUrl || !meta['og:title']))) return {};
  const name = metadataText(meta['og:title'] || meta['twitter:title'] || found.title, 140);
  const image_url = externalImage([meta['og:image:secure_url'], meta['og:image'], meta['twitter:image']], source);
  // UNIQLO labels its item pages as "website" even when the canonical URL
  // identifies the item. This fallback only supplies descriptive fields.
  if (!productPage) return { name, image_url };
  const baseCode = currency(meta['product:price:currency'] ?? meta['og:price:currency']);
  const base = amount(meta['product:price:amount'] ?? meta['og:price:amount']);
  const saleCode = currency(meta['product:sale_price:currency']) || baseCode;
  const sale = amount(meta['product:sale_price:amount']);
  const onSale = sale !== null && Boolean(saleCode);
  const code = onSale ? saleCode : baseCode;
  const price = onSale ? sale : base;
  const regularCode = currency(meta['product:original_price:currency'] ?? meta['product:regular_price:currency']) || code;
  const explicitRegular = amount(meta['product:original_price:amount'] ?? meta['product:regular_price:amount']);
  const regular = explicitRegular !== null ? (regularCode === code ? explicitRegular : null)
    : (onSale && baseCode === code ? base : null);
  return {
    name, image_url,
    price: selector.length || !code ? null : price,
    original_price: !selector.length && code && price !== null && regular > price ? regular : null,
    currency: code, availability: selector.length ? '' : stock(meta['product:availability']),
  };
}

function embeddedProduct(found, source, selector) {
  const records = [];
  for (const state of found.embedded) {
    const page = state?.props?.pageProps;
    const candidates = [state?.product, page?.product, page?.productData?.product];
    for (const value of candidates) {
      if (!value || !recordOnPage(value, source)) continue;
      if (schemaIs(value, 'Product') || schemaIs(value, 'ProductGroup')) records.push(value);
      else if (value.name && value.offers) records.push({ ...value, '@type': 'Product' });
    }
  }
  return structuredProduct(records, source, selector);
}

export function extractProduct(markup, source, { openGraphIdentity = false } = {}) {
  const url = new URL(source);
  const selector = variantQuery(url);
  const found = scanMarkup(markup);
  const challenge = /^(?:access denied|just a moment|attention required|security verification|robot check|captcha)(?:[.!:\s|–—-]*(?:cloudflare|akamai|best buy|costco|walmart))?$/i
    .test(found.title.replace(/[\s.!…]+$/, '').trim()) || found.challenge;
  if (challenge) return { restricted: true };
  const ld = structuredProduct(found.jsonLd, url, selector);
  const micro = structuredProduct(found.microdata, url, selector);
  const embedded = embeddedProduct(found, url, selector);
  const head = headProduct(found, url, selector, openGraphIdentity);
  const candidates = [ld, micro, embedded, head];
  const selected = candidates.some((entry) => entry.variantResolved);
  const variantUnverified = selector.length > 0 && !selected;
  const ambiguous = [ld, micro, embedded].some((entry) => entry.ambiguous);
  const priced = candidates.filter((entry) => entry.price != null && (!selector.length || entry.variantResolved));
  const sale = priced.find((entry) => entry.original_price > entry.price && priced.every((other) =>
    other.currency === entry.currency && (other.price === entry.price || other.price === entry.original_price)));
  const best = sale ?? priced[0];
  const conflict = !sale && priced.some((entry) => entry.price !== best.price || entry.currency !== best.currency);
  const safePrice = best && !conflict && !ambiguous && !variantUnverified;
  const originals = safePrice ? new Set(priced.map((entry) => entry.original_price).filter((value) => value > best.price)) : new Set();
  const original = originals.size === 1 ? originals.values().next().value : null;
  return {
    name: candidates.find((entry) => entry.name)?.name ?? '',
    image_url: candidates.find((entry) => entry.image_url)?.image_url ?? '',
    price: safePrice ? best.price : null,
    original_price: original,
    currency: safePrice ? best.currency : '',
    availability: !variantUnverified && !ambiguous
      ? candidates.find((entry) => entry.availability && (!selector.length || entry.variantResolved))?.availability ?? '' : '',
    variant: candidates.find((entry) => entry.variant)?.variant ?? '',
    ambiguous: ambiguous || conflict, variantUnverified, malformed: found.malformed,
    storefrontCurrency: found.currency || head.currency || '',
  };
}

export function shopifyProduct(data, url, currencyCode) {
  const handle = url.pathname.match(/\/products\/([\w-]+)\/?$/i)?.[1];
  if (!handle || data?.handle !== handle || !Array.isArray(data.variants) || !data.variants.length || data.variants.length > 250) return null;
  const selector = variantQuery(url);
  const variants = data.variants;
  if (variants.some((entry) => !entry || typeof entry !== 'object')) return null;
  const matches = selector.length ? variants.filter((entry) => selector.every(([key, value]) => {
    if (key === 'variant' || key === 'variantid') return String(entry.id) === value;
    if (key === 'sku' || key === 'skuid') return String(entry.sku ?? '').toLowerCase() === value;
    return false;
  })) : variants;
  const variant = matches.length === 1 ? matches[0] : null;
  const code = currency(currencyCode);
  const cents = (value) => Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000_000 ? value : null;
  const facts = samePrice(matches.map((entry) => {
    const price = cents(entry.price);
    const original = cents(entry.compare_at_price);
    return { price: code ? price : null, original_price: code && price !== null && original > price ? original : null,
      currency: code, availability: entry.available === true ? 'In stock' : entry.available === false ? 'Out of stock' : '' };
  }));
  return {
    name: metadataText(data.title, 140), image_url: externalImage([variant?.featured_image?.src, data.featured_image], url),
    ...facts,
    variant: variant?.title === 'Default Title' ? '' : metadataText(variant?.title, 120),
    variantUnverified: selector.length > 0 && !variant,
    ambiguous: !selector.length && variants.length > 1 && Boolean(code) && facts.price === null,
  };
}
