import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { localRuntime } from './local-runtime.mjs';

if (existsSync('.dev.vars')) process.loadEnvFile('.dev.vars');
await import('./build.mjs');
const { default: worker } = await import('../dist/server/index.js');
const setup = process.env.OWNER_SETUP_CODE || randomBytes(24).toString('base64url');
const env = await localRuntime('outputs/local-data', {
  SESSION_SECRET: process.env.SESSION_SECRET || randomBytes(48).toString('base64url'),
  OWNER_SETUP_CODE: setup,
  JWL_AUTH_MODE: process.env.JWL_AUTH_MODE,
  FREE_OWNER_EMAIL: process.env.FREE_OWNER_EMAIL,
  FREE_OWNER_TOKEN_SHA256: process.env.FREE_OWNER_TOKEN_SHA256,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_OWNER_ID: process.env.SUPABASE_OWNER_ID,
});
const server = createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method;
    const request = new Request(`http://${incoming.headers.host}${incoming.url}`, {
      method, headers: incoming.headers,
      ...(['GET', 'HEAD'].includes(method) ? {} : { body: Readable.toWeb(incoming), duplex: 'half' }),
    });
    const response = await worker.fetch(request, env);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (!response.body) return outgoing.end();
    const stream = Readable.fromWeb(response.body);
    outgoing.on('close', () => stream.destroy());
    stream.pipe(outgoing);
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end();
  }
});
const port = Number(process.env.JWL_DEV_PORT || 4173);
server.listen(port, '127.0.0.1', async () => {
  console.log(`Wishlist preview: http://127.0.0.1:${port}`);
  if (env.JWL_AUTH_MODE !== 'free-token' && !env.SUPABASE_URL && !await env.DB.prepare('SELECT id FROM owner WHERE id=1').first()) {
    console.log(`Local owner setup code: ${setup}`);
  }
});
