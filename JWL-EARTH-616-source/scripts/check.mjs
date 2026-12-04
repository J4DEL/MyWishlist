import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { DEFAULT_SITE, DEFAULT_THEME } from '../shared/config.js';
import { matchingItems } from '../client/wishlist.js';
import { DecorationLayer, decorationPlacement } from '../client/decorations.js';
import { imageFileProblem } from '../client/image-upload.js';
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
  const dashboard = await (await send('/client/admin.js')).text();
  assert.doesNotMatch(dashboard, /data-autofill|data-refresh-all|data-refresh-price/);
  await send('/client/image-upload.js');
  for (const type of ['image/png', 'image/jpeg', 'image/webp', 'image/gif']) {
    assert.equal(imageFileProblem(new File(['fixture'], 'image', { type })), '');
  }
  assert.match(imageFileProblem(new File([], 'empty.gif', { type: 'image/gif' })), /empty/);
  assert.match(imageFileProblem(new File(['fixture'], 'image.svg', { type: 'image/svg+xml' })), /PNG/);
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
  await send('/api/admin/upload', { method: 'POST', body: new Uint8Array(8 * 1024 * 1024 + 1), owner: true, expected: 413 });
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

  // An item saved by the older dashboard keeps its optional fields and media
  // through a manual-only edit. Tracking endpoints are unavailable to owners.
  const previousDetails = { original_price: 9999, availability: 'In stock', variant: 'Black',
    price_checked_at: '2026-12-03T00:00:00.000Z' };
  await environment.DB.prepare(`UPDATE wishlist_items SET original_price=?,availability=?,variant=?,price_checked_at=?,
    image_url=? WHERE id=?`).bind(...Object.values(previousDetails), url, itemId).run();
  const manual = { ...item, price: '71.90', priority: 4, image_url: url };
  await send('/api/admin/items/' + itemId, { method: 'PUT', owner: true, body: manual });
  const manuallyEdited = (await read()).items[0];
  assert.equal(manuallyEdited.price, 7190);
  assert.equal(manuallyEdited.image_url, url);
  assert.equal(manuallyEdited.notes, item.notes);
  const persistedDetails = await environment.DB.prepare(
    'SELECT original_price,availability,variant,price_checked_at FROM wishlist_items WHERE id=?',
  ).bind(itemId).first();
  assert.deepEqual({ ...persistedDetails }, previousDetails);
  await send('/api/admin/product-lookup', { method: 'POST', owner: true, body: { url: item.product_url }, expected: 404 });
  await send('/api/admin/price-refresh/' + itemId, { method: 'POST', owner: true, expected: 404 });

  const settings = {
    asset_url: url, asset_type: type, name: 'Animated decoration', anchor: 'custom', x: 16, y: 87,
    size: 90, opacity: .7, visible: true, mobile_visible: true, display_order: 2,
  };
  assert.deepEqual(decorationPlacement({ anchor: 'header', x: 0, y: 100 }), { row: 'top', x: 100, offset: 22 / 33 });
  assert.deepEqual(decorationPlacement({ anchor: 'custom', x: 67, y: 50 }), { row: 'middle', x: 67, offset: .5 });
  assert.deepEqual(decorationPlacement({ anchor: 'custom', x: 16, y: 100 }), { row: 'bottom', x: 16, offset: 1 });
  const desktopOnly = { ...settings, mobile_visible: false };
  assert.match(DecorationLayer([desktopOnly], { mobile: false, reducedMotion: false }).bottom, /<img /);
  assert.equal(DecorationLayer([desktopOnly], { mobile: true, reducedMotion: false }).bottom, '');
  for (const asset_type of ['image/gif', 'image/png', 'image/webp']) {
    assert.match(DecorationLayer([{ ...settings, asset_type }], { mobile: true, reducedMotion: true }).bottom, /<canvas /);
  }
  await send('/api/admin/decorations', { method: 'POST', body: settings, expected: 401 });
  const { id: decorationId } = await (await send('/api/admin/decorations', {
    method: 'POST', owner: true, body: settings,
  })).json();
  const [publishedDecoration] = (await read()).decorations;
  assert.deepEqual(
    [publishedDecoration.x, publishedDecoration.y, publishedDecoration.size, publishedDecoration.opacity, publishedDecoration.mobile_visible],
    [16, 87, 90, .7, 1],
  );
  await send('/api/admin/decorations/' + decorationId, {
    method: 'PUT', owner: true, body: { ...settings, size: 261 }, expected: 400,
  });
  await send('/api/admin/decorations/' + decorationId, {
    method: 'PUT', owner: true, body: { ...settings, visible: false, size: 124, opacity: .37, mobile_visible: false },
  });
  assert.equal((await read()).decorations.length, 0);

  environment.close();
  environment = await localRuntime(directory, config);
  assert.equal((await (await send('/api/auth/session', { owner: true })).json()).authenticated, true);
  const restored = (await read()).items[0];
  assert.equal(restored.priority, 4);
  assert.equal(restored.price, 7190);
  assert.equal(restored.notes, item.notes);
  assert.equal(restored.image_url, url);
  const [storedDecoration] = (await (await send('/api/admin/data', { owner: true })).json()).decorations;
  assert.deepEqual([storedDecoration.x, storedDecoration.y, storedDecoration.size, storedDecoration.opacity, storedDecoration.mobile_visible],
    [16, 87, 124, .37, 0]);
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
  console.log('Passed: manual wishlist, legacy data, request bounds, conditional sync, Free owner credentials, KV GIFs, and persistence.');
} finally {
  environment.close();
  await rm(directory, { recursive: true, force: true });
}
