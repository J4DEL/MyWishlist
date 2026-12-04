CREATE TABLE kv_media (
  key TEXT PRIMARY KEY NOT NULL,
  size_bytes INTEGER NOT NULL CHECK(size_bytes BETWEEN 1 AND 8388608),
  content_type TEXT NOT NULL CHECK(content_type IN ('image/png','image/jpeg','image/gif','image/webp')),
  ready INTEGER NOT NULL DEFAULT 0 CHECK(ready IN (0,1))
);
