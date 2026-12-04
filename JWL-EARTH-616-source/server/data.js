import { DEFAULT_CATEGORIES, DEFAULT_LAYOUT, DEFAULT_SITE, DEFAULT_THEME, IMAGE_TYPES, MAX_IMAGE_BYTES, MEDIA_PATH } from '../shared/config.js';
import { body, error, json, readBytes } from './http.js';
import { confirmedPriceCheck, productLookup, refreshItemPrice } from './products.js';
import * as validate from './validation.js';

const ID = /^[a-f0-9-]{36}$/;

export async function initialize(db) {
  const current = await db.prepare('SELECT updated_at FROM public_revision WHERE id=1').first();
  if (current) {
    if (!current.updated_at) {
      await db.prepare("UPDATE public_revision SET updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1 AND updated_at IS NULL").run();
    }
    return;
  }
  await db.batch([
    ...DEFAULT_CATEGORIES.map((name, index) => db.prepare(`INSERT OR IGNORE INTO categories(id,name,display_order)
      SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM public_revision WHERE id=1)`)
      .bind(name.toLowerCase(), name, (index + 1) * 10)),
    db.prepare('INSERT OR IGNORE INTO layout_settings VALUES(1,?)').bind(JSON.stringify(DEFAULT_LAYOUT)),
    db.prepare("INSERT OR IGNORE INTO public_revision(id,updated_at) VALUES(1,strftime('%Y-%m-%dT%H:%M:%fZ','now'))"),
  ]);
}

export async function snapshot(db, owner = false) {
  const results = await db.batch([
    db.prepare(owner ? 'SELECT * FROM wishlist_items ORDER BY created_at DESC,id'
      : 'SELECT id,name,product_url,image_url,price,currency,category_id,priority,notes,availability,created_at,updated_at FROM wishlist_items ORDER BY created_at DESC,id'),
    db.prepare('SELECT * FROM categories ORDER BY display_order,name'),
    db.prepare(owner ? 'SELECT * FROM appearance' : "SELECT * FROM appearance WHERE id='published'"),
    db.prepare(owner ? 'SELECT * FROM decorations ORDER BY display_order,id' : 'SELECT * FROM decorations WHERE visible=1 ORDER BY display_order,id'),
    db.prepare('SELECT layout_configuration FROM layout_settings WHERE id=1'),
    db.prepare('SELECT revision,updated_at FROM public_revision WHERE id=1'),
  ]);
  const appearanceById = Object.fromEntries(results[2].results.map((row) => [
    row.id, { site: JSON.parse(row.site_settings), theme: JSON.parse(row.theme_settings) },
  ]));
  return {
    items: results[0].results,
    categories: results[1].results,
    appearance: appearanceById.published ?? { site: DEFAULT_SITE, theme: DEFAULT_THEME },
    ...(owner ? { draft: appearanceById.draft ?? null } : {}),
    decorations: results[3].results,
    layout: JSON.parse(results[4].results[0].layout_configuration),
    ...results[5].results[0],
  };
}

export function events(db) {
  const encoder = new TextEncoder();
  let cancelled = false;
  let timer;
  let resume;
  const stream = new ReadableStream({
    async start(controller) {
      let last;
      let heartbeat = 0;
      const deadline = Date.now() + 55_000;
      try {
        while (!cancelled && Date.now() < deadline) {
          const { revision } = await db.prepare('SELECT revision FROM public_revision WHERE id=1').first();
          if (cancelled) return;
          if (revision !== last) {
            controller.enqueue(encoder.encode(`retry: 1500\nevent: revision\ndata: ${revision}\n\n`));
            last = revision;
            heartbeat = Date.now();
          } else if (Date.now() - heartbeat >= 10_000) {
            controller.enqueue(encoder.encode('event: heartbeat\ndata: 1\n\n'));
            heartbeat = Date.now();
          }
          await new Promise((resolve) => {
            resume = resolve;
            timer = setTimeout(resolve, 2_000);
          });
        }
        if (!cancelled) controller.close();
      } catch (failure) {
        if (!cancelled) controller.error(failure);
      }
    },
    cancel() {
      cancelled = true;
      clearTimeout(timer);
      resume?.();
    },
  });
  return new Response(stream, { headers: {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache, no-store, no-transform',
    'x-accel-buffering': 'no',
  } });
}

async function removeOrphan(env, url) {
  if (!MEDIA_PATH.test(url ?? '')) return;
  // Retire the URL in the same database statement that checks its references.
  // This prevents another editor from reusing it while the bucket deletion runs.
  const retired = await env.DB.prepare(`INSERT INTO retired_media(url) SELECT ? WHERE NOT EXISTS (
    SELECT 1 FROM wishlist_items WHERE image_url=?
    UNION ALL SELECT 1 FROM decorations WHERE asset_url=?
    UNION ALL SELECT 1 FROM appearance WHERE json_extract(theme_settings,'$.background_image')=?
  ) ON CONFLICT DO NOTHING RETURNING url`).bind(url, url, url, url).first();
  if (retired) await env.BUCKET.delete(url.slice(7));
}

async function cleanup(env, url) {
  try {
    await removeOrphan(env, url);
  } catch (failure) {
    console.error('Media cleanup failed', failure.message);
  }
}

async function requireStoredImage(env, url, expectedType) {
  if (!MEDIA_PATH.test(url ?? '')) return;
  const object = await env.BUCKET.head(url.slice(7));
  if (!object || (expectedType && object.httpMetadata?.contentType !== expectedType)) {
    error(400, 'This upload is unavailable. Choose the image again.');
  }
}

async function manageItems(request, env, id, input) {
  const db = env.DB;
  const previous = id ? await db.prepare('SELECT * FROM wishlist_items WHERE id=?').bind(id).first() : null;
  if (id && !previous) error(404, 'This item was already removed.');
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM wishlist_items WHERE id=?').bind(id).run();
    await cleanup(env, previous.image_url);
    return json({ id });
  }
  const values = validate.item(input);
  const availability = validate.text(input.availability ?? previous?.availability, 'Availability', 60);
  const priceRefreshEnabled = input.price_refresh_enabled === undefined
    ? previous?.price_refresh_enabled ?? 1 : Number(input.price_refresh_enabled === true);
  const checkedAt = await confirmedPriceCheck(db, values[1], input.price_checked_at)
    ?? (previous?.product_url === values[1] ? previous.price_checked_at : null);
  await requireStoredImage(env, values[2]);
  if (input.category_id && !await db.prepare('SELECT 1 FROM categories WHERE id=?').bind(input.category_id).first()) {
    error(400, 'Choose an existing category.');
  }
  const itemId = id ?? crypto.randomUUID();
  if (previous) {
    const result = await db.prepare(`UPDATE wishlist_items SET name=?,product_url=?,image_url=?,price=?,
      currency=?,category_id=?,priority=?,notes=?,availability=?,price_checked_at=?,price_refresh_enabled=?,
      updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? RETURNING id`)
      .bind(...values, availability, checkedAt, priceRefreshEnabled, itemId).first();
    if (!result) error(404, 'This item was already removed.');
    if (previous.image_url !== values[2]) await cleanup(env, previous.image_url);
  } else {
    await db.prepare(`INSERT INTO wishlist_items(name,product_url,image_url,price,currency,category_id,priority,notes,
      availability,price_checked_at,price_refresh_enabled,id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(...values, availability, checkedAt, priceRefreshEnabled, itemId).run();
  }
  return json({ id: itemId });
}

async function manageCategories(request, db, id, input) {
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM categories WHERE id=?').bind(id).run();
    return json({ id });
  }
  const values = validate.category(input);
  const categoryId = id ?? crypto.randomUUID();
  try {
    if (id) {
      const result = await db.prepare('UPDATE categories SET name=?,display_order=? WHERE id=? RETURNING id')
        .bind(...values, id).first();
      if (!result) error(404, 'This category was already removed.');
    } else {
      await db.prepare('INSERT INTO categories(name,display_order,id) VALUES(?,?,?)').bind(...values, categoryId).run();
    }
  } catch (failure) {
    if (failure.message.includes('UNIQUE constraint failed')) error(409, 'A category with that name already exists.');
    throw failure;
  }
  return json({ id: categoryId });
}

async function manageAppearance(request, env, mode) {
  const { site, theme } = validate.appearance(await body(request));
  await requireStoredImage(env, theme.background_image);
  const db = env.DB;
  const previous = await db.prepare("SELECT json_extract(theme_settings,'$.background_image') AS url FROM appearance WHERE id=? OR (?='published' AND id='draft')")
    .bind(mode, mode).all();
  const save = db.prepare(`INSERT INTO appearance(id,site_settings,theme_settings) VALUES(?,?,?)
    ON CONFLICT(id) DO UPDATE SET site_settings=excluded.site_settings,theme_settings=excluded.theme_settings,
    updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`).bind(mode, JSON.stringify(site), JSON.stringify(theme));
  if (mode === 'published') await db.batch([save, db.prepare("DELETE FROM appearance WHERE id='draft'")]);
  else await save.run();
  for (const { url } of previous.results) {
    if (theme.background_image !== url) await cleanup(env, url);
  }
  return json({ appearance: { site, theme } });
}

async function manageDecorations(request, env, id, input) {
  const db = env.DB;
  const previous = id ? await db.prepare('SELECT * FROM decorations WHERE id=?').bind(id).first() : null;
  if (id && !previous) error(404, 'This decoration was already removed.');
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM decorations WHERE id=?').bind(id).run();
    await cleanup(env, previous.asset_url);
    return json({ id });
  }
  const decorationId = id ?? crypto.randomUUID();
  const values = validate.decoration(input);
  await requireStoredImage(env, input.asset_url, input.asset_type);
  if (previous) {
    const result = await db.prepare(`UPDATE decorations SET asset_url=?,asset_type=?,name=?,anchor=?,x=?,y=?,
      size=?,opacity=?,visible=?,mobile_visible=?,display_order=? WHERE id=? RETURNING id`).bind(...values, id).first();
    if (!result) error(404, 'This decoration was already removed.');
    if (previous.asset_url !== input.asset_url) await cleanup(env, previous.asset_url);
  } else {
    await db.prepare(`INSERT INTO decorations(asset_url,asset_type,name,anchor,x,y,size,opacity,visible,mobile_visible,display_order,id)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(...values, decorationId).run();
  }
  return json({ id: decorationId });
}

function imageType(bytes) {
  const at = (start, count) => String.fromCharCode(...bytes.slice(start, start + count));
  if (bytes.length < 16) return '';
  if (at(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
  if (['GIF87a', 'GIF89a'].includes(at(0, 6))) return 'image/gif';
  if (at(0, 4) === 'RIFF' && at(8, 4) === 'WEBP') return 'image/webp';
  return '';
}

async function upload(request, env) {
  const type = request.headers.get('content-type');
  if (!IMAGE_TYPES.includes(type)) error(415, 'Use a PNG, JPEG, GIF or WebP image.');
  const bytes = await readBytes(request, MAX_IMAGE_BYTES, 'Upload an image up to 8 MB.');
  if (!bytes.length) error(400, 'Choose an image to upload.');
  if (imageType(bytes) !== type) error(415, 'The file does not match a supported image format.');
  const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }[type];
  const key = `${crypto.randomUUID()}.${extension}`;
  await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: type } });
  return json({ url: `/media/${key}`, type }, 201);
}

export async function serveMedia(request, env, path, authorized) {
  if (!MEDIA_PATH.test(path)) error(404, 'Image not found.');
  const published = await env.DB.prepare(`SELECT 1 FROM wishlist_items WHERE image_url=?
    UNION ALL SELECT 1 FROM decorations WHERE asset_url=? AND visible=1
    UNION ALL SELECT 1 FROM appearance WHERE id='published' AND json_extract(theme_settings,'$.background_image')=?
    LIMIT 1`).bind(path, path, path).first();
  if (!published && !await authorized()) error(404, 'Image not found.');
  const object = await env.BUCKET.get(path.slice(7));
  if (!object) error(404, 'Image not found.');
  return new Response(request.method === 'HEAD' ? null : object.body, { headers: {
    'content-type': object.httpMetadata.contentType,
    'cache-control': published ? 'public, max-age=60' : 'private, no-store',
    'x-content-type-options': 'nosniff',
    'cross-origin-resource-policy': 'same-origin',
  } });
}

export async function adminData(path, request, env) {
  const [, , , section, id] = path.split('/');
  const method = request.method;
  if (section === 'data' && !id && method === 'GET') return json(await snapshot(env.DB, true));
  if (section === 'upload' && !id && method === 'POST') return upload(request, env);
  if (section === 'product-lookup' && !id && method === 'POST') {
    const metadata = await productLookup(env.DB, (await body(request)).url);
    if (metadata.error) error(422, metadata.error);
    return json(metadata);
  }
  if (section === 'price-refresh' && ID.test(id ?? '') && method === 'POST') return refreshItemPrice(env.DB, id);
  if (section === 'appearance' && ['draft', 'published'].includes(id) && method === 'PUT') return manageAppearance(request, env, id);
  const handlers = {
    items: (input) => manageItems(request, env, id, input),
    categories: (input) => manageCategories(request, env.DB, id, input),
    decorations: (input) => manageDecorations(request, env, id, input),
  };
  if (!Object.hasOwn(handlers, section)) error(404, 'Page not found.');
  if (id && !ID.test(id) && !(section === 'categories' && DEFAULT_CATEGORIES.some((name) => name.toLowerCase() === id))) error(404, 'Record not found.');
  if ((id && ['PUT', 'DELETE'].includes(method)) || (!id && method === 'POST')) {
    return handlers[section](method === 'DELETE' ? null : await body(request));
  }
  error(405, 'Method unavailable.');
}
