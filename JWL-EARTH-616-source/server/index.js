import { authRoute, isOwner } from './auth.js';
import { adminData, initialize, serveMedia, snapshot } from './data.js';
import { HttpError, error, json, requireSameOrigin } from './http.js';
import assets from './assets.generated.js';

const pageHeaders = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-cache',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: http: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

function staticResponse(asset, method) {
  return new Response(method === 'HEAD' ? null : asset.content, { headers: {
    ...pageHeaders, 'content-type': asset.type,
  } });
}

export default {
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    const method = request.method;
    const read = method === 'GET' || method === 'HEAD';
    try {
      if (read && Object.hasOwn(assets, pathname)) return staticResponse(assets[pathname], method);
      if (read && ['/', '/admin', '/admin/'].includes(pathname)) return staticResponse(assets['/index.html'], method);
      if (!pathname.startsWith('/api/') && !pathname.startsWith('/media/')) error(404, 'Page not found.');
      if (!read) requireSameOrigin(request);
      if (!env.DB || (!env.MEDIA && !env.BUCKET)) error(503, 'The wishlist is awaiting storage configuration.');
      if (read && pathname.startsWith('/media/')) return await serveMedia(request, env, pathname, () => isOwner(request, env));
      if (pathname.startsWith('/api/auth/')) return await authRoute(pathname.slice(10), request, env);
      if (pathname.startsWith('/api/admin/') && !await isOwner(request, env)) error(401, 'Sign in to manage the wishlist.');
      if (method === 'GET' && pathname === '/api/wishlist') {
        const revision = await initialize(env.DB);
        if (searchParams.get('revision') === String(revision)) {
          return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
        }
        return json(await snapshot(env.DB));
      }
      if (pathname.startsWith('/api/admin/')) {
        await initialize(env.DB);
        return await adminData(pathname, request, env);
      }
      error(404, 'Page not found.');
    } catch (failure) {
      if (failure instanceof HttpError) return json({ error: failure.message, code: failure.code }, failure.status);
      if (failure.message?.includes('JWL_RETIRED_MEDIA')) return json({ error: 'This image was removed in another edit. Upload it again.' }, 409);
      console.error('Wishlist request failed', failure.message);
      return json({ error: 'The wishlist could not complete this request. Try again shortly.' }, 503);
    }
  },
};
