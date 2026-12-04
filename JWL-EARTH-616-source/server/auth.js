import { pbkdf2, timingSafeEqual } from 'node:crypto';
import { body, error, json } from './http.js';

const encoder = new TextEncoder();
const SESSION_AGE = 60 * 60 * 24 * 14;
const SALT_PATTERN = /^[0-9a-f]{32}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FREE_TOKEN = /^[A-Za-z0-9_-]{64}$/;

function freeConfiguration(env) {
  if (env.JWL_AUTH_MODE !== 'free-token') return null;
  const email = env.FREE_OWNER_EMAIL?.trim().toLowerCase();
  const verifier = env.FREE_OWNER_TOKEN_SHA256?.trim().toLowerCase();
  if (!emailPattern.test(email ?? '') || !/^[a-f0-9]{64}$/.test(verifier ?? '')) {
    error(503, 'Owner access is awaiting authentication configuration.');
  }
  return { email, verifier };
}

function hostedOwner(request, env) {
  const email = env.SITES_OWNER_EMAIL?.trim().toLowerCase();
  if (!email || !request.headers.get('oai-authenticated-user-id')) return null;
  return request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase() === email ? email : null;
}

function managedConfiguration(env) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_OWNER_ID } = env;
  if (!SUPABASE_URL && !SUPABASE_PUBLISHABLE_KEY && !SUPABASE_OWNER_ID) return null;
  const project = /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(SUPABASE_URL ?? '');
  const owner = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(SUPABASE_OWNER_ID ?? '');
  if (!project || !owner || !SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) {
    error(503, 'Owner access is awaiting authentication configuration.');
  }
  return { url: SUPABASE_URL, key: SUPABASE_PUBLISHABLE_KEY, ownerId: SUPABASE_OWNER_ID.toLowerCase() };
}

async function verifyManagedOwner(config, email, password) {
  let response;
  try {
    const endpoint = new URL('/auth/v1/token?grant_type=password', config.url);
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { apikey: config.key, 'content-type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ email, password }),
    });
  } catch {
    error(503, 'The sign-in service is temporarily unavailable.');
  }
  if (response.status === 429) error(429, 'Too many attempts. Try again later.');
  if (response.status >= 500) error(503, 'The sign-in service is temporarily unavailable.');
  const result = response.ok ? await response.json() : null;
  if (result?.user?.id !== config.ownerId) error(401, 'Email or password is incorrect.');
}

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(value) {
  return Uint8Array.from(value.match(/../g), (byte) => Number.parseInt(byte, 16));
}

function randomHex(bytes) {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function digest(value) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

function sessionDigest(env, token) {
  const mode = env.JWL_AUTH_MODE === 'free-token'
    ? `${env.FREE_OWNER_EMAIL}:${env.FREE_OWNER_TOKEN_SHA256}:` : '';
  return digest(`${env.SESSION_SECRET}:${mode}${token}`);
}

function passwordHash(password, salt) {
  return new Promise((resolve, reject) => {
    pbkdf2(password, fromHex(salt), 600_000, 32, 'sha256', (failure, hash) => {
      if (failure) reject(failure);
      else resolve(hex(hash));
    });
  });
}

function matches(left, right) {
  return left.length === right.length && timingSafeEqual(encoder.encode(left), encoder.encode(right));
}

function cookieName(request) {
  return new URL(request.url).protocol === 'https:' ? '__Host-jwl_session' : 'jwl_local_session';
}

function cookie(request, token, age) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${cookieName(request)}=${token}; Max-Age=${age}; Path=/; HttpOnly; SameSite=Strict${secure}`;
}

async function sessionHash(request, env) {
  const prefix = cookieName(request) + '=';
  const token = (request.headers.get('cookie') ?? '').split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix))?.slice(prefix.length);
  return token && /^[0-9a-f]{64}$/.test(token) && env.SESSION_SECRET
    ? sessionDigest(env, token)
    : null;
}

export async function isOwner(request, env) {
  const token = await sessionHash(request, env);
  if (!token) return false;
  return Boolean(await env.DB.prepare('SELECT 1 FROM sessions WHERE token_hash=? AND expires_at>?')
    .bind(token, Math.floor(Date.now() / 1000)).first());
}

async function issueSession(request, env) {
  const token = randomHex(32);
  const secretHash = await sessionDigest(env, token);
  const now = Math.floor(Date.now() / 1000);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),
    env.DB.prepare('INSERT INTO sessions(token_hash,expires_at) VALUES(?,?)').bind(secretHash, now + SESSION_AGE),
  ]);
  return json({ authenticated: true }, 200, { 'set-cookie': cookie(request, token, SESSION_AGE) });
}

async function throttle(request, env, route) {
  const client = request.headers.get('cf-connecting-ip') ?? 'local';
  const scope = await digest(`${env.SESSION_SECRET}:${route}:${client}`);
  const now = Math.floor(Date.now() / 1000);
  const [, result] = await env.DB.batch([
    env.DB.prepare('DELETE FROM auth_attempts WHERE window_until<=?').bind(now),
    env.DB.prepare(`INSERT INTO auth_attempts(scope,count,window_until) VALUES(?,1,?)
      ON CONFLICT(scope) DO UPDATE SET count=MIN(count+1,9) RETURNING count`).bind(scope, now + 900),
  ]);
  if (result.results[0].count > 8) error(429, 'Too many attempts. Try again in 15 minutes.');
  return scope;
}

export async function authRoute(route, request, env) {
  if (route === 'session' && request.method === 'GET') {
    if (freeConfiguration(env) || managedConfiguration(env)) return json({ authenticated: await isOwner(request, env), setup: false });
    const owner = await env.DB.prepare('SELECT id FROM owner WHERE id=1').first();
    const authenticated = await isOwner(request, env);
    if (owner) return json({ authenticated, setup: false });
    if (env.SITES_OWNER_EMAIL) {
      return json({ authenticated, setup: hostedOwner(request, env) ? 'verified' : false, verifyOwner: true });
    }
    return json({ authenticated, setup: env.OWNER_SETUP_CODE ? 'code' : false });
  }
  if (request.method !== 'POST') error(405, 'Method unavailable.');
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) error(503, 'Owner access is awaiting configuration.');
  if (route === 'logout') {
    const token = await sessionHash(request, env);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(token).run();
    return json({ authenticated: false }, 200, { 'set-cookie': cookie(request, '', 0) });
  }
  if (route !== 'login' && route !== 'setup') error(404, 'Page not found.');
  const free = freeConfiguration(env);
  const managed = free ? null : managedConfiguration(env);
  if ((free || managed) && route === 'setup') error(403, 'Owner setup is closed.');
  const verifiedEmail = route === 'setup' && env.SITES_OWNER_EMAIL ? hostedOwner(request, env) : null;
  if (route === 'setup' && env.SITES_OWNER_EMAIL && !verifiedEmail) error(403, 'Verify the site owner first.');
  const attempt = await throttle(request, env, route);
  const input = await body(request);
  const email = verifiedEmail ?? (typeof input.email === 'string' ? input.email.trim().toLowerCase() : '');
  const password = typeof input.password === 'string' ? input.password : '';
  if (email.length > 254 || !emailPattern.test(email) || !password || password.length > 128) {
    error(400, 'Enter a valid email and password.');
  }
  if (free || managed) {
    if (free) {
      // This mode verifies only a generated 48-byte random key. User-chosen
      // passwords still use PBKDF2 locally or the configured auth provider.
      if (!FREE_TOKEN.test(password) || !matches(await digest(password), free.verifier) || email !== free.email) {
        error(401, 'Email or password is incorrect.');
      }
    } else {
      await verifyManagedOwner(managed, email, password);
    }
    await env.DB.prepare('DELETE FROM auth_attempts WHERE scope=?').bind(attempt).run();
    return issueSession(request, env);
  }
  const owner = await env.DB.prepare('SELECT * FROM owner WHERE id=1').first();
  if (route === 'setup') {
    if (owner || (!verifiedEmail && !env.OWNER_SETUP_CODE)) error(403, 'Owner setup is closed.');
    if (!verifiedEmail) {
      const setupCode = typeof input.code === 'string' ? input.code.trim() : '';
      if (!matches(await digest(setupCode), await digest(env.OWNER_SETUP_CODE))) error(403, 'The setup code is incorrect.');
    }
    if (password.length < 12) error(400, 'Use a password of at least 12 characters.');
    const salt = randomHex(16);
    const hash = await passwordHash(password, salt);
    const result = await env.DB.prepare('INSERT OR IGNORE INTO owner VALUES(1,?,?,?)').bind(email, salt, hash).run();
    if (!result.meta.changes) error(409, 'Owner setup already completed. Sign in instead.');
  } else {
    const salt = owner && SALT_PATTERN.test(owner.password_salt) ? owner.password_salt : '0'.repeat(32);
    const hash = await passwordHash(password, salt);
    if (!owner || !matches(hash, owner.password_hash) || email !== owner.email) error(401, 'Email or password is incorrect.');
  }
  await env.DB.prepare('DELETE FROM auth_attempts WHERE scope=?').bind(attempt).run();
  return issueSession(request, env);
}
