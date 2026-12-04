import { safeUrl } from '../shared/config.js';

// Entries are exact official storefront hosts. A merchant's CNAME, a URL
// shortener, or a shared hosting suffix is never a lookup destination.
const shopifyPath = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?products\/[\w-]+\/?$/i;
const stores = [
  { name: 'LEGO', hosts: ['www.lego.com', 'lego.com'], path: /^\/[\w-]+\/product\/[\w-]+\/?$/i },
  { name: 'Best Buy Canada', hosts: ['www.bestbuy.ca', 'bestbuy.ca'], path: /^\/(?:en-ca\/product|fr-ca\/produit)\/(?:[\w-]+\/)?\d+\/?$/i },
  { name: 'IKEA', hosts: ['www.ikea.com', 'ikea.com'], path: /\/p\/[^/]+\/?$/i, htmlLimit: 1280 * 1024 },
  { name: 'Costco', hosts: ['www.costco.ca', 'costco.ca', 'www.costco.com', 'costco.com'],
    path: /(?:\.product\.\d+\.html|\/p\/(?:-\/)?[^/]+\/\d+)\/?$/i },
  { name: 'Apple', hosts: ['www.apple.com', 'apple.com'], path: /\/(?:shop\/|iphone-|macbook-|ipad-|apple-watch-|airpods-|mac-mini|mac-studio|mac-pro|imac)/i },
  { name: 'Samsung', hosts: ['www.samsung.com', 'samsung.com'], path: /\/(?:buy\/|[^/]+\/[^/]+\/[^/]+\/)/i },
  { name: 'Indigo', hosts: ['www.indigo.ca', 'indigo.ca'], path: /\/(?:[^/]+\/)?[^/]+\/[\w-]+\.html$/i },
  { name: 'Simons', hosts: ['www.simons.ca', 'simons.ca'], path: /\/product\b|--[0-9-]+\/?$/i },
  { name: 'UNIQLO', hosts: ['www.uniqlo.com', 'uniqlo.com'], path: /\/products\/[A-Z0-9]/i, openGraphIdentity: true },
  { name: 'Nike', hosts: ['www.nike.com', 'nike.com'], path: /\/t\/[^/]+/i },
  { name: 'Adidas', hosts: ['www.adidas.ca', 'adidas.ca', 'www.adidas.com', 'adidas.com'], path: /\/[A-Z0-9]{4,12}\.html$/i },
  { name: 'Canada Computers', hosts: ['www.canadacomputers.com', 'canadacomputers.com'], path: /\/(?:product_info\.php|product\/)/i },
  { name: 'Newegg', hosts: ['www.newegg.ca', 'newegg.ca', 'www.newegg.com', 'newegg.com'], path: /\/p\/[A-Z0-9-]+\/?$/i },
  { name: 'Keychron', hosts: ['www.keychron.com', 'keychron.com', 'keychron.ca', 'www.keychron.ca'], path: shopifyPath, shopify: true },
  { name: 'NuPhy', hosts: ['nuphy.com', 'www.nuphy.com'], path: shopifyPath, shopify: true },
];

const restricted = [
  { name: 'Amazon', hosts: ['www.amazon.ca', 'amazon.ca', 'www.amazon.com', 'amazon.com', 'a.co', 'amzn.to'] },
  { name: 'Temu', hosts: ['www.temu.com', 'temu.com'] },
  { name: 'AliExpress', hosts: ['www.aliexpress.com', 'aliexpress.com'] },
  { name: 'Walmart', hosts: ['www.walmart.ca', 'walmart.ca', 'www.walmart.com', 'walmart.com'] },
  { name: 'Etsy', hosts: ['www.etsy.com', 'etsy.com'] },
  { name: 'eBay', hosts: ['www.ebay.ca', 'ebay.ca', 'www.ebay.com', 'ebay.com'] },
  { name: 'SHEIN', hosts: ['ca.shein.com', 'us.shein.com', 'www.shein.com', 'shein.com'] },
];

export function retailerFor(input) {
  const href = safeUrl(typeof input === 'string' ? input.trim() : '');
  if (!href) return {};
  const url = new URL(href);
  if (url.protocol !== 'https:' || url.port) return {};
  const store = stores.find((entry) => entry.hosts.includes(url.hostname));
  if (!store) return { blocked: restricted.find((entry) => entry.hosts.includes(url.hostname))?.name };
  if (!store.path.test(url.pathname)) return { store };
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.*|gclid|fbclid|msclkid)$/i.test(key)) url.searchParams.delete(key);
  }
  return { url, store };
}

export function variantQuery(url) {
  return [...url.searchParams]
    .filter(([key, value]) => value && /^(variant|variantid|sku|skuid|pid|style|modelcode|color|colour|size|colordisplaycode|sizedisplaycode)$/i.test(key))
    .map(([key, value]) => [key.toLowerCase(), value.toLowerCase()]);
}

export function retailerRedirect(location, from, original, store) {
  if (!location) return null;
  let candidate;
  try { candidate = new URL(location, from); }
  catch { return null; }
  const target = retailerFor(candidate.href);
  if (!target.url || target.store !== store) return null;
  const requested = variantQuery(original);
  const redirected = variantQuery(target.url);
  if (requested.some(([key, value]) => !redirected.some(([nextKey, nextValue]) => key === nextKey && value === nextValue))) return null;
  for (const [key, value] of original.searchParams) {
    if (/^(country|currency|locale|market)$/i.test(key) && !target.url.searchParams.getAll(key).includes(value)) return null;
  }
  // A redirect to another market can change taxes, currency, and inventory.
  if (original.hostname.replace(/^www\./, '') !== target.url.hostname.replace(/^www\./, '')) return null;
  const market = (url) => url.pathname.match(/^\/(?:[a-z]{2}-[a-z]{2}|[a-z]{2}\/[a-z]{2}|ca|us|uk|gb|au|de|fr|jp)(?=\/)/i)?.[0]?.toLowerCase();
  if (market(original) && market(original) !== market(target.url)) return null;
  return target.url;
}
