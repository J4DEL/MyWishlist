ALTER TABLE wishlist_items ADD COLUMN availability TEXT NOT NULL DEFAULT '' CHECK(length(availability)<=60);
--> statement-breakpoint
ALTER TABLE wishlist_items ADD COLUMN price_checked_at TEXT;
--> statement-breakpoint
ALTER TABLE wishlist_items ADD COLUMN price_refresh_enabled INTEGER NOT NULL DEFAULT 1 CHECK(price_refresh_enabled IN (0,1));
--> statement-breakpoint
CREATE TABLE product_lookup_cache (
  url TEXT PRIMARY KEY NOT NULL,
  result TEXT NOT NULL CHECK(json_valid(result)),
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX product_lookup_cache_expiry ON product_lookup_cache(expires_at);
--> statement-breakpoint
CREATE TABLE product_lookup_budget (
  scope TEXT PRIMARY KEY NOT NULL,
  interval_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);
