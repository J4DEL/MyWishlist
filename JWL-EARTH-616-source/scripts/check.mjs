import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DEFAULT_SITE, DEFAULT_THEME } from '../shared/config.js';
import { matchingItems } from '../client/wishlist.js';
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
let stream;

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

  const decoder = new TextDecoder();
  stream = (await send('/api/events')).body.getReader();
  assert.match(decoder.decode((await stream.read()).value), /data: 0/);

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
  assert.match(decoder.decode((await stream.read()).value), /data: [1-9]/);
  await stream.cancel();
  stream = undefined;
  const visible = await read();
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
  console.log('Passed: public read, owner verification and sessions, write authorization, CRUD, filtering, live revisions, draft isolation, uploads, decoration deletion, and persistence.');
} finally {
  await stream?.cancel();
  environment.close();
  await rm(directory, { recursive: true, force: true });
}
