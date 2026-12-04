import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { DEFAULT_SITE, DEFAULT_THEME } from '../shared/config.js';
import { matchingItems } from '../client/wishlist.js';
import { refreshPrices } from '../client/price-refresh.js';
import { extractProduct } from '../server/productMetadata.js';
import { lookupUrl } from '../server/products.js';
import { localRuntime } from './local-runtime.mjs';

await import('./build.mjs');
const { default: worker } = await import('../dist/server/index.js');
const directory = await mkdtemp(join(tmpdir(), 'jwl-check-'));
const config = {
  SESSION_SECRET: randomBytes(48).toString('base64url'),
  OWNER_SETUP_CODE: randomBytes(24).toString('base64url'),
};
const origin = 'https://wishlist.test';
let environment = await localRuntime(directory, config);
let cookie;

async function send(path, settings = {}) {
  const { method = 'GET', body, owner = false, from = origin, expected = 200, identity = {} } = settings;
  const headers = new Headers(identity);
  if (owner) headers.set('cookie', cookie);
  if (method !== 'GET') headers.set('origin', from);
  if (body) headers.set('content-type', body instanceof Uint8Array ? 'image/gif' : 'application/json');
  const response = await worker.fetch(new Request(origin + path, {
    method, headers, body: body instanceof Uint8Array ? body : JSON.stringify(body),
  }), environment);
  assert.equal(response.status, expected, `${method} ${path}`);
  return response;
}

async function read() {
  return (await send('/api/wishlist')).json();
}

try {
  assert.match(await (await send('/')).text(), /<title>J.WL/);
  assert.match(await (await send('/admin')).text(), /client\/app\.js/);
  assert.equal((await read()).items.length, 0);
  assert.equal((await read()).categories.length, 6);
  await send('/api/admin/data', { expected: 401 });
  await send('/api/admin/items', { method: 'POST', expected: 401 });
  await send('/api/auth/setup', { method: 'POST', from: 'https://foreign.test', expected: 403 });
  const credentials = { email: 'owner@example.test', password: 'test account passphrase' };
  const setup = await send('/api/auth/setup', { method: 'POST', body: { ...credentials, code: config.OWNER_SETUP_CODE } });
  const header = setup.headers.get('set-cookie');
  assert.match(header, /__Host-jwl_session=.*; HttpOnly; SameSite=Strict; Secure/);
  cookie = header.split(';')[0];
  await send('/api/auth/setup', { method: 'POST', body: { ...credentials, code: config.OWNER_SETUP_CODE }, expected: 403 });
  await send('/api/auth/login', { method: 'POST', body: { ...credentials, password: 'wrong password' }, expected: 401 });

  await send('/api/wishlist?revision=0', { expected: 204 });

  const { id: category } = await (await send('/api/admin/categories', {
    method: 'POST', owner: true, body: { name: 'Custom', display_order: 5 },
  })).json();
  await send('/api/admin/categories/' + category, {
    method: 'PUT', owner: true, body: { name: 'Keyboard gear', display_order: 5 },
  });
  const item = {
    name: 'Test keyboard', product_url: 'https://example.test/keyboard', category_id: category,
    priority: 5, price: '80.05', currency: 'CAD', notes: 'Preferred colour: black',
  };
  await send('/api/admin/items', { method: 'POST', owner: true, body: { ...item, product_url: 'javascript:alert(1)' }, expected: 400 });
  await send('/api/admin/items', { method: 'POST', owner: true, body: { ...item, notes: 'a'.repeat(25_000) }, expected: 413 });
  await send('/api/admin/items', { method: 'POST', owner: true, body: item, from: 'https://foreign.test', expected: 403 });
  const { id: itemId } = await (await send('/api/admin/items', { method: 'POST', owner: true, body: item })).json();
  const visible = await (await send('/api/wishlist?revision=0')).json();
  await send('/api/wishlist?revision=' + visible.revision, { expected: 204 });
  assert.equal(visible.items[0].price, 8005);
  assert.equal(visible.items[0].product_url, item.product_url);
  assert.equal(matchingItems(visible.items, { category, sort: 'most', price: '50to100', min: '', max: '' })[0].id, itemId);
  assert.equal(matchingItems(visible.items, { category, sort: 'low', price: 'under25', min: '', max: '' }).length, 0);
  await send('/api/admin/items/' + itemId, {
    method: 'PUT', owner: true, body: { ...item, price: '', priority: 4 },
  });
  assert.equal((await read()).items[0].price, null);

  const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  await send('/api/admin/upload', { method: 'POST', body: gif, expected: 401 });
  await send('/api/admin/upload', { method: 'POST', body: new Uint8Array(20), owner: true, expected: 415 });
  const { url, type } = await (await send('/api/admin/upload', { method: 'POST', owner: true, body: gif, expected: 201 })).json();
  await send(url, { expected: 404 });
  const theme = { site: { ...DEFAULT_SITE, title: 'CUSTOM TITLE' }, theme: { ...DEFAULT_THEME, background_image: url } };
  await send('/api/admin/appearance/draft', { method: 'PUT', owner: true, body: theme });
  assert.equal((await read()).appearance.site.title, DEFAULT_SITE.title);
  assert.equal((await (await send('/api/admin/data', { owner: true })).json()).draft.site.title, 'CUSTOM TITLE');
  await send(url, { expected: 404 });
  await send('/api/admin/appearance/published', { method: 'PUT', owner: true, body: theme });
  assert.equal((await read()).appearance.site.title, 'CUSTOM TITLE');
  assert.ok((await read()).items.some((entry) => entry.id === itemId));
  assert.deepEqual(Buffer.from(await (await send(url)).arrayBuffer()), gif);

  const settings = {
    asset_url: url, asset_type: type, name: 'Animated decoration', anchor: 'custom', x: 16, y: 87,
    size: 90, opacity: .7, visible: true, mobile_visible: true, display_order: 2,
  };
  const { id: decorationId } = await (await send('/api/admin/decorations', {
    method: 'POST', owner: true, body: settings,
  })).json();
  assert.equal((await read()).decorations[0].y, 87);
  await send('/api/admin/decorations/' + decorationId, {
    method: 'PUT', owner: true, body: { ...settings, visible: false, size: 124 },
  });
  assert.equal((await read()).decorations.length, 0);

  environment.close();
  environment = await localRuntime(directory, config);
  assert.equal((await (await send('/api/auth/session', { owner: true })).json()).authenticated, true);
  assert.equal((await read()).items[0].priority, 4);
  await send('/api/admin/decorations/' + decorationId, { method: 'DELETE', owner: true });
  await send(url);
  const { url: privateUpload } = await (await send('/api/admin/upload', { method: 'POST', owner: true, body: gif, expected: 201 })).json();
  const { id: secondDecoration } = await (await send('/api/admin/decorations', {
    method: 'POST', owner: true, body: { ...settings, asset_url: privateUpload },
  })).json();
  await send('/api/admin/decorations/' + secondDecoration, { method: 'DELETE', owner: true });
  assert.equal(await environment.BUCKET.head(privateUpload.slice(7)), null);
  await send('/api/admin/items', { method: 'POST', owner: true, body: { ...item, image_url: privateUpload }, expected: 400 });
  await send('/api/admin/categories/' + category, { method: 'DELETE', owner: true });
  assert.equal((await read()).items[0].category_id, null);
  await send('/api/admin/items/' + itemId, { method: 'DELETE', owner: true });
  assert.equal((await read()).items.length, 0);

  const productUrl = 'https://www.bestbuy.ca/en-ca/product/test/12345678';
  const retailerItem = { ...item, product_url: productUrl, category_id: null };
  const ld = (value) => `<script type="application/ld+json">${JSON.stringify(value)}</script>`;
  const product = {
    '@type': ['Thing', 'Product'], name: 'Test product', image: { contentUrl: '/media/test.jpg' },
    offers: { '@type': 'Offer', price: '49.99', priceCurrency: 'CAD', availability: 'https://schema.org/InStock' },
  };
  assert.equal(extractProduct(ld({ '@graph': [product] }), productUrl).price, 4999);
  assert.equal(extractProduct(ld({ ...product, offers: { '@type': 'AggregateOffer', lowPrice: 1, priceCurrency: 'CAD' } }), productUrl).price, null);
  assert.equal(extractProduct(ld({ ...product, offers: [{ price: 0, priceCurrency: 'CAD' }, { price: 2, priceCurrency: 'CAD' }] }), productUrl).price, null);
  assert.equal(extractProduct(ld({ ...product, offers: { price: 0, priceCurrency: 'CAD' } }), productUrl).price, 0);
  assert.equal(lookupUrl('https://www.bestbuy.ca:8500/path'), null);
  assert.equal(lookupUrl('http://www.bestbuy.ca/path'), null);
  assert.equal(lookupUrl('https://www.bestbuy.ca@other.test/path'), null);
  assert.equal(lookupUrl('https://127.0.0.1/'), null);
  const bulkCalls = [];
  const bulk = await refreshPrices([
    { id: 'saved', price_refresh_enabled: 1 }, { id: 'locked', price_refresh_enabled: 0 },
    { id: 'unsupported', price_refresh_enabled: 1 }, { id: 'limited', price_refresh_enabled: 1 },
    { id: 'unreached', price_refresh_enabled: 1 },
  ], async (id) => {
    bulkCalls.push(id);
    if (id === 'unsupported') throw Object.assign(new Error('Unavailable'), { status: 422 });
    if (id === 'limited') throw Object.assign(new Error('Try again later'), { status: 429 });
  }, () => {});
  assert.deepEqual(bulkCalls, ['saved', 'unsupported', 'limited']);
  assert.deepEqual(bulk, { total: 4, refreshed: 1, unavailable: 1, stop: 'Try again later' });

  const originalFetch = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = async (url, options) => {
    assert.equal(options.redirect, 'manual');
    assert.equal(typeof options.signal.aborted, 'boolean');
    assert.equal(new URL(url).hostname, 'www.bestbuy.ca');
    fetched++;
    const fixture = new URL(url).searchParams.get('fixture');
    if (fixture === 'redirect') return new Response(null, { status: 302, headers: { location: 'https://other.test' } });
    if (fixture === 'safe') return new Response(null, { status: 302, headers: { location: productUrl } });
    if (fixture === 'large') return new Response(' '.repeat(896 * 1024) + ld(product), { headers: { 'content-type': 'text/html' } });
    if (fixture === 'late') return new Response(' '.repeat(300 * 1024) + ld(product), { headers: { 'content-type': 'text/html' } });
    if (fixture === 'denied' || denyRefresh) return new Response(null, { status: 403 });
    return new Response(ld(product), { headers: { 'content-type': 'text/html; charset=utf-8' } });
  };
  let denyRefresh = false;
  try {
    const lookup = (url, extra = {}) => send('/api/admin/product-lookup', { method: 'POST', owner: true, body: { url }, ...extra });
    await lookup(productUrl, { owner: false, expected: 401 });
    await lookup('https://www.bestbuy.ca.other.test/path', { expected: 422 });
    assert.equal((await (await lookup('https://www.amazon.ca/dp/B000000000', { expected: 422 })).json()).code, 'unsupported_retailer');
    assert.equal(fetched, 0);
    await environment.DB.prepare('INSERT INTO product_lookup_cache VALUES(?,?,?)')
      .bind(productUrl, JSON.stringify({ error: 'Legacy failure' }), Date.now() / 1000 + 300).run();
    const result = await (await lookup(productUrl + '#fragment')).json();
    assert.equal(result.name, 'Test product');
    assert.equal(result.image_url, 'https://www.bestbuy.ca/media/test.jpg');
    assert.equal(result.availability, 'In stock');
    assert.equal(result.price, 4999);
    const cached = await (await lookup(productUrl)).json();
    assert.equal(cached.checked_at, result.checked_at);
    assert.equal(fetched, 1);
    for (const [fixture, code] of [['redirect', 'redirect_blocked'], ['large', 'metadata_limit'], ['denied', 'retailer_restricted']]) {
      const failure = await (await lookup(productUrl + '?fixture=' + fixture, { expected: 422 })).json();
      assert.equal(failure.code, code);
    }
    assert.equal((await (await lookup(productUrl + '?fixture=safe')).json()).price, 4999);
    assert.equal((await (await lookup(productUrl + '?fixture=late')).json()).price, 4999);
    const { id: parsedId } = await (await send('/api/admin/items', {
      method: 'POST', owner: true, body: { ...retailerItem, availability: 'Check in store', original_price: '79.99', price_checked_at: cached.checked_at },
    })).json();
    const refresh = (expected = 200) => send('/api/admin/price-refresh/' + parsedId, { method: 'POST', owner: true, expected });
    assert.equal((await (await refresh()).json()).price, 4999);
    const found = (await read()).items[0];
    assert.equal(found.availability, 'Check in store');
    assert.equal(found.price_checked_at, undefined);
    const saved = (await (await send('/api/admin/data', { owner: true })).json()).items[0];
    assert.equal(saved.price_checked_at, result.checked_at);
    assert.equal(saved.original_price, 7999);
    await environment.DB.prepare('UPDATE product_lookup_cache SET expires_at=0 WHERE url=?').bind('metadata-v2:' + productUrl).run();
    denyRefresh = true;
    assert.equal((await (await refresh(422)).json()).code, 'retailer_restricted');
    const retained = (await (await send('/api/admin/data', { owner: true })).json()).items[0];
    assert.equal(retained.price, 4999);
    assert.equal(retained.original_price, 7999);
    assert.equal(retained.price_checked_at, result.checked_at);
    denyRefresh = false;
    await send('/api/admin/items/' + parsedId, { method: 'PUT', owner: true,
      body: { ...retailerItem, price: 100, variant: 'Hand-picked model', price_refresh_enabled: false } });
    await refresh(409);
    assert.equal((await read()).items[0].price, 10000);
    const edited = (await (await send('/api/admin/data', { owner: true })).json()).items[0];
    assert.equal(edited.variant, 'Hand-picked model');
    assert.equal(edited.price_checked_at, null);
    const minute = Math.floor(Date.now() / 60000);
    await environment.DB.prepare("UPDATE product_lookup_budget SET interval_start=?,count=24 WHERE scope='minute'").bind(minute).run();
    await lookup(productUrl + '?fixture=limited', { expected: 429 });
    await send('/api/admin/items/' + parsedId, { method: 'DELETE', owner: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
  await send('/api/auth/logout', { method: 'POST', owner: true });
  await send('/api/admin/data', { owner: true, expected: 401 });
  assert.equal((await send('/api/auth/login', { method: 'POST', body: credentials })).status, 200);

  environment.close();
  environment = await localRuntime(join(directory, 'hosted-owner'), { ...config, SITES_OWNER_EMAIL: credentials.email });
  const identity = { 'oai-authenticated-user-id': 'verified-owner', 'oai-authenticated-user-email': credentials.email };
  const otherIdentity = { ...identity, 'oai-authenticated-user-email': 'someone-else@example.test' };
  const preflight = await (await send('/api/auth/session')).json();
  assert.deepEqual(preflight, { authenticated: false, setup: false, verifyOwner: true });
  await send('/api/auth/setup', { method: 'POST', identity: otherIdentity, body: credentials, expected: 403 });
  await send('/api/auth/setup', { method: 'POST', body: { ...credentials, code: config.OWNER_SETUP_CODE }, expected: 403 });
  assert.equal((await (await send('/api/auth/session', { identity })).json()).setup, 'verified');
  await send('/api/auth/setup', { method: 'POST', identity, body: { password: credentials.password } });
  await send('/api/auth/setup', { method: 'POST', identity, body: { password: credentials.password }, expected: 403 });
  await send('/api/auth/login', { method: 'POST', body: credentials });

  environment.close();
  const ownerToken = randomBytes(48).toString('base64url');
  const freeConfig = {
    ...config,
    JWL_AUTH_MODE: 'free-token',
    FREE_OWNER_EMAIL: credentials.email,
    FREE_OWNER_TOKEN_SHA256: createHash('sha256').update(ownerToken).digest('hex'),
  };
  environment = await localRuntime(join(directory, 'free-worker'), freeConfig);
  delete environment.BUCKET;
  const uploads = new Map();
  let readsAvailable = false;
  environment.MEDIA = {
    async put(key, value, { metadata }) {
      assert.ok(value instanceof ArrayBuffer);
      uploads.set(key, { value: Buffer.from(value), metadata });
    },
    async getWithMetadata(key, { type }) {
      assert.equal(type, 'stream');
      const entry = readsAvailable ? uploads.get(key) : null;
      return { value: entry ? new Blob([entry.value]).stream() : null, metadata: entry?.metadata };
    },
    async delete(key) { uploads.delete(key); },
  };
  await send('/api/auth/setup', { method: 'POST', body: { ...credentials, code: config.OWNER_SETUP_CODE }, expected: 403 });
  await send('/api/auth/login', { method: 'POST', body: credentials, expected: 401 });
  const freeLogin = await send('/api/auth/login', { method: 'POST', body: { email: credentials.email, password: ownerToken } });
  cookie = freeLogin.headers.get('set-cookie').split(';')[0];
  assert.equal((await (await send('/api/auth/session', { owner: true })).json()).authenticated, true);

  // GIF89a with two different 1x1 frames, a delay, and a looping extension.
  const animatedGif = Buffer.from(
    '47494638396101000100800000000000ffffff21ff0b4e45545343415045322e300301000000' +
    '21f90400050000002c000000000100010000020244010021f90400050000002c00000000010001000002024c01003b', 'hex',
  );
  const freeUpload = await (await send('/api/admin/upload', {
    method: 'POST', owner: true, body: animatedGif, expected: 201,
  })).json();
  const { id: gifId } = await (await send('/api/admin/decorations', {
    method: 'POST', owner: true, body: { ...settings, asset_url: freeUpload.url, visible: true },
  })).json();
  assert.equal((await read()).decorations[0].id, gifId);
  await send(freeUpload.url, { expected: 404 });
  readsAvailable = true;
  const visitorGif = await send(freeUpload.url);
  assert.equal(visitorGif.headers.get('content-type'), 'image/gif');
  assert.deepEqual(Buffer.from(await visitorGif.arrayBuffer()), animatedGif);
  await send('/api/admin/decorations/' + gifId, { method: 'DELETE', owner: true });
  assert.equal(uploads.size, 0);
  assert.equal(await environment.DB.prepare('SELECT 1 FROM kv_media').first(), null);
  environment.FREE_OWNER_TOKEN_SHA256 = 'f'.repeat(64);
  await send('/api/admin/data', { owner: true, expected: 401 });
  console.log('Passed: wishlist, product autofill, price overrides, cache, request bounds, conditional sync, Free owner credentials, KV GIFs, and persistence.');
} finally {
  environment.close();
  await rm(directory, { recursive: true, force: true });
}
