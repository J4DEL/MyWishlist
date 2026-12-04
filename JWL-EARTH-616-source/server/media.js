import { error } from './http.js';

// Leave space for other Workers sharing the account's 1 GB Free KV allowance.
const KV_MEDIA_QUOTA = 512 * 1024 * 1024;

export async function storeImage(env, key, bytes, contentType) {
  if (!env.MEDIA) {
    await env.BUCKET.put(key, bytes, { httpMetadata: { contentType } });
    return;
  }

  const reserved = await env.DB.prepare(
    'INSERT INTO kv_media(key,size_bytes,content_type) SELECT ?,?,? ' +
    'WHERE (SELECT COALESCE(SUM(size_bytes),0) FROM kv_media)+?<=? RETURNING key',
  ).bind(key, bytes.byteLength, contentType, bytes.byteLength, KV_MEDIA_QUOTA).first();
  if (!reserved) error(507, 'Image storage is full. Remove unused images before uploading again.');
  try {
    await env.MEDIA.put(key, bytes.buffer, { metadata: { contentType } });
  } catch {
    // Retain the quota reservation if we can't confirm cleanup after an uncertain write.
    try {
      await env.MEDIA.delete(key);
      await env.DB.prepare('DELETE FROM kv_media WHERE key=?').bind(key).run();
    } catch {
      console.error('Could not clean up an incomplete image upload.');
    }
    error(503, 'Image storage is temporarily unavailable. Try again later.');
  }
  await env.DB.prepare('UPDATE kv_media SET ready=1 WHERE key=?').bind(key).run();
}

export async function imageTypeInStorage(env, key) {
  if (env.MEDIA) {
    // The database confirms successful writes even if a KV cache is still catching up.
    const row = await env.DB.prepare('SELECT content_type,ready FROM kv_media WHERE key=?').bind(key).first();
    if (row) return row.ready ? row.content_type : null;
  }
  const object = await env.BUCKET?.head(key);
  return object?.httpMetadata?.contentType ?? null;
}

export async function loadImage(env, key) {
  if (env.MEDIA) {
    const { value, metadata } = await env.MEDIA.getWithMetadata(key, { type: 'stream' });
    if (value && metadata?.contentType) return { body: value, contentType: metadata.contentType };
  }
  const object = await env.BUCKET?.get(key);
  if (object) return { body: object.body, contentType: object.httpMetadata.contentType };
  return null;
}

export async function deleteImage(env, key) {
  if (env.MEDIA) {
    const row = await env.DB.prepare('SELECT 1 FROM kv_media WHERE key=?').bind(key).first();
    if (row) {
      await env.MEDIA.delete(key);
      await env.DB.prepare('DELETE FROM kv_media WHERE key=?').bind(key).run();
      return;
    }
  }
  await env.BUCKET?.delete(key);
}
