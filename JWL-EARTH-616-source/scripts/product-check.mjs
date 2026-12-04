import assert from 'node:assert/strict';
import { extractProduct, shopifyProduct } from '../server/productMetadata.js';
import { retailerFor, retailerRedirect } from '../server/retailers.js';
import { fetchProduct } from '../server/products.js';

const source = 'https://www.lego.com/en-ca/product/sample-12345';
const ld = (value) => '<script type="application/ld+json">' + JSON.stringify(value) + '</script>';
const doc = (markup) => '<html><head>' + markup + '</head></html>';
const meta = (key, value) => '<meta content="' + value + '" property="' + key + '">';
const offer = (price, priceCurrency = 'CAD') => ({ '@type': 'Offer', price, priceCurrency });
const product = (name, fields = {}) => ({ '@type': 'Product', name, ...fields });
const primary = { name: 'Set & Friends', price: 6999, currency: 'CAD', original_price: 8999 };
const og = (attrs) => Object.entries(attrs).map(([key, value]) => meta(key, value)).join('');
const head = og({ 'og:type': 'product', 'og:title': 'Set &amp; Friends', 'og:image': 'https://images.example.com/set.png',
  'product:price:amount': '89.99', 'product:price:currency': 'CAD', 'product:sale_price:amount': '69.99',
  'product:availability': 'in stock' });

const ogResult = extractProduct(doc(head), source);
for (const [key, value] of Object.entries(primary)) assert.equal(ogResult[key], value);
assert.equal(ogResult.availability, 'In stock');
assert.equal(ogResult.image_url, 'https://images.example.com/set.png');
assert.equal(extractProduct(doc(head + ld(product('Set & Friends', { offers: offer(69.99) }))), source).original_price, 8999);
assert.equal(extractProduct(doc(head + ld(product('Set & Friends', { offers: offer(79.99) }))), source).ambiguous, true);
assert.equal(extractProduct(doc(head + ld(product('Set & Friends', { offers: offer(89.99) }))), source).price, 6999);
assert.equal(extractProduct(doc(meta('og:title', 'Home')), source).name, '');
const retailerIdentity = doc(og({ 'og:type': 'website', 'og:url': source, 'og:title': 'Canonical item', 'og:image': '/hero.png' }));
assert.equal(extractProduct(retailerIdentity, source, { openGraphIdentity: true }).name, 'Canonical item');
assert.equal(extractProduct(retailerIdentity, source + '-other', { openGraphIdentity: true }).name, '');
assert.equal(extractProduct(doc('<script>const tag = ' + JSON.stringify(head) + '</script>'), source).name, '');
assert.equal(extractProduct(doc('<script type=application/ld+json>{bad JSON}</script>' + head), source).price, 6999);
assert.equal(extractProduct(doc(meta('og:type', 'product') + meta('og:title', 'Product') +
  meta('og:image', 'https://127.0.0.1/photo.jpg')), source).image_url, '');
assert.equal(extractProduct(doc(ld(product('No currency', { offers: { price: 9 } }))), source).price, null);
assert.equal(extractProduct(doc(ld(product('Sample', { offers: [
  { '@type': 'Offer', price: 1, priceCurrency: 'USD' }, { '@type': 'Offer', price: 1 },
] }))), source).price, null);

const microdata = '<item itemscope itemtype="https://schema.org/Product"><h1 itemprop="name">Desk &amp; Lamp</h1>' +
  '<img itemprop="image" src="/lamp.png"><div itemprop="offers" itemscope itemtype="https://schema.org/Offer">' +
  '<meta itemprop="price" content="24.50"><meta itemprop="priceCurrency" content="EUR">' +
  '<link itemprop="availability" href="https://schema.org/InStock"></div></item>';
const micro = extractProduct(microdata, source);
assert.equal(micro.name, 'Desk & Lamp');
assert.equal(micro.price, 2450);
assert.equal(micro.currency, 'EUR');
assert.equal(micro.availability, 'In stock');
assert.equal(extractProduct(doc(head) + '<div itemscope itemtype="https://schema.org/Organization">' +
  '<meta itemprop="price" content="123"></div>', source).price, 6999);

const variants = {
  '@type': 'ProductGroup', name: 'Set', url: source, hasVariant: [
    product('Set Red', { sku: '101', color: 'Red', url: source + '?variant=101', offers: offer(49) }),
    product('Set Blue', { sku: '102', color: 'Blue', url: source + '?variant=102', offers: offer(89) }),
  ],
};
const picked = extractProduct(doc(head + ld(variants)), source + '?variant=102');
assert.equal(picked.name, 'Set Blue');
assert.equal(picked.variant, 'Blue');
assert.equal(picked.price, 8900);
assert.equal(extractProduct(doc(head + ld(variants)), source).ambiguous, true);
assert.equal(extractProduct(doc(head + ld(variants)), source + '?variant=999').variantUnverified, true);
const brokenVariant = structuredClone(variants);
brokenVariant.hasVariant[1].offers.url = source + '?variant=101';
assert.equal(extractProduct(doc(head + ld(brokenVariant)), source + '?variant=102').price, null);
const next = '<script type="application/json" id="__NEXT_DATA__">' +
  JSON.stringify({ props: { pageProps: { product: { name: 'Published product', url: source, offers: offer(20, 'USD') },
    recommendation: product('Unrelated', { offers: offer(1) }) } } }) + '</script>';
assert.equal(extractProduct(doc(next), source).price, 2000);
assert.equal(extractProduct(doc(next), source + '-other').name, '');
assert.equal(extractProduct(doc('<title>Just a moment...</title>'), source).restricted, true);
assert.equal(extractProduct(doc('<script>let x="<form id=\"captcha-form\"></form>"</script>' + head), source).restricted, undefined);

const trusted = retailerFor(source + '?variant=102&utm_source=email#photo');
assert.equal(trusted.url.search, '?variant=102');
assert.equal(retailerFor('https://www.lego.com.evil.test/en-ca/product/item').url, undefined);
assert.equal(retailerFor('https://www.lego.com@evil.test/en-ca/product/item').url, undefined);
assert.equal(retailerFor('https://a-store.myshopify.com/products/item').url, undefined);
assert.equal(retailerFor('https://www.amazon.ca/dp/B000000000').blocked, 'Amazon');
assert.equal(retailerFor('http://www.lego.com/en-ca/product/item').url, undefined);
assert.equal(retailerFor('https://[::1]/en-ca/product/item').url, undefined);
assert.equal(retailerRedirect('https://169.254.169.254/latest', trusted.url, trusted.url, trusted.store), null);
assert.equal(retailerRedirect('https://www.bestbuy.ca/en-ca/product/name/12345678', trusted.url, trusted.url, trusted.store), null);
assert.equal(retailerRedirect('/en-us/product/sample-12345?variant=102', trusted.url, trusted.url, trusted.store), null);
assert.equal(retailerRedirect('/en-ca/product/sample-12345', trusted.url, trusted.url, trusted.store), null);
assert.equal(retailerRedirect('/en-ca/product/new-slug-12345?variant=102', trusted.url, trusted.url, trusted.store).search, '?variant=102');

const shop = retailerFor('https://www.keychron.com/products/test-board?variant=2');
const listing = {
  title: 'Test board', handle: 'test-board', featured_image: '//cdn.shopify.com/a.jpg',
  variants: [{ id: 1, title: 'Red', price: 5000, available: true },
    { id: 2, title: 'Blue', price: 7999, compare_at_price: 9999, available: false }],
};
const shopItem = shopifyProduct(listing, shop.url, 'USD');
assert.equal(shopItem.price, 7999);
assert.equal(shopItem.original_price, 9999);
assert.equal(shopItem.variant, 'Blue');
assert.equal(shopItem.availability, 'Out of stock');
assert.equal(shopifyProduct(listing, shop.url, '').price, null);
assert.equal(shopifyProduct(listing, new URL(shop.url.pathname, shop.url), 'USD').ambiguous, true);

const originalFetch = globalThis.fetch;
const htmlResponse = (markup, options = {}) => new Response(markup, { ...options, headers: { 'content-type': 'text/html' } });
try {
  let requests = 0;
  globalThis.fetch = async (url, options) => {
    ++requests;
    assert.equal(options.redirect, 'manual');
    assert.equal(new URL(url).hostname, shop.url.hostname);
    return url.endsWith('.js')
      ? new Response(JSON.stringify(listing), { headers: { 'content-type': 'text/javascript' } })
      : htmlResponse(doc('<script>Shopify.currency = {"active":"USD"};</script>' + head));
  };
  assert.equal((await fetchProduct(shop.url, shop.store)).price, 7999);
  assert.equal(requests, 2);
  globalThis.fetch = async () => { ++requests; return new Response(null, { status: 403 }); };
  assert.equal((await fetchProduct(shop.url, shop.store)).code, 'retailer_restricted');
  assert.equal(requests, 3);
  globalThis.fetch = async () => new Response(null, { status: 503 });
  assert.equal((await fetchProduct(trusted.url, trusted.store)).code, 'retailer_http');
  globalThis.fetch = async () => { throw new DOMException('Test timeout', 'TimeoutError'); };
  assert.equal((await fetchProduct(trusted.url, trusted.store)).code, 'timeout');
  globalThis.fetch = async () => htmlResponse('<title>Page</title>');
  assert.equal((await fetchProduct(trusted.url, trusted.store)).code, 'missing_metadata');
  globalThis.fetch = async () => htmlResponse('<script type="application/ld+json">{incomplete}</script>');
  assert.equal((await fetchProduct(trusted.url, trusted.store)).code, 'parse_failure');
  globalThis.fetch = async () => htmlResponse(doc(head));
  assert.equal((await fetchProduct(trusted.url, trusted.store)).diagnostic.code, 'ambiguous_variant');
} finally {
  globalThis.fetch = originalFetch;
}
console.log('Passed: metadata sources, explicit variants, partial matches, Shopify, access errors and redirect restrictions.');
