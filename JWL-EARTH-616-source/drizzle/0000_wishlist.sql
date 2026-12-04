CREATE TABLE categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(name)) BETWEEN 1 AND 35),
  display_order INTEGER NOT NULL DEFAULT 0 CHECK(display_order BETWEEN 0 AND 999)
);
--> statement-breakpoint
CREATE TABLE wishlist_items (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 140),
  product_url TEXT NOT NULL,
  image_url TEXT,
  price INTEGER CHECK(price >= 0),
  currency TEXT NOT NULL DEFAULT 'CAD' CHECK(currency GLOB '[A-Z][A-Z][A-Z]'),
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  priority INTEGER NOT NULL CHECK(priority BETWEEN 1 AND 5),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
--> statement-breakpoint
CREATE INDEX items_category ON wishlist_items(category_id);
--> statement-breakpoint
CREATE TABLE appearance (
  id TEXT PRIMARY KEY NOT NULL CHECK(id IN ('published','draft')),
  site_settings TEXT NOT NULL CHECK(json_valid(site_settings)),
  theme_settings TEXT NOT NULL CHECK(json_valid(theme_settings)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
--> statement-breakpoint
CREATE TABLE layout_settings (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  layout_configuration TEXT NOT NULL CHECK(json_valid(layout_configuration))
);
--> statement-breakpoint
CREATE TABLE decorations (
  id TEXT PRIMARY KEY NOT NULL,
  asset_url TEXT NOT NULL,
  asset_type TEXT NOT NULL CHECK(asset_type IN ('image/png','image/jpeg','image/gif','image/webp')),
  name TEXT NOT NULL,
  anchor TEXT NOT NULL CHECK(anchor IN ('top-left','top-right','bottom-left','bottom-right','header','footer','custom')),
  x REAL NOT NULL CHECK(x BETWEEN 0 AND 100),
  y REAL NOT NULL CHECK(y BETWEEN 0 AND 100),
  size INTEGER NOT NULL CHECK(size BETWEEN 24 AND 260),
  opacity REAL NOT NULL CHECK(opacity BETWEEN 0 AND 1),
  visible INTEGER NOT NULL CHECK(visible IN (0,1)),
  mobile_visible INTEGER NOT NULL CHECK(mobile_visible IN (0,1)),
  display_order INTEGER NOT NULL DEFAULT 0 CHECK(display_order BETWEEN 0 AND 999)
);
--> statement-breakpoint
CREATE TABLE public_revision (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  revision INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT
);
--> statement-breakpoint
CREATE TABLE owner (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  email TEXT NOT NULL COLLATE NOCASE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX sessions_expiry ON sessions(expires_at);
--> statement-breakpoint
CREATE TABLE auth_attempts (
  scope TEXT PRIMARY KEY NOT NULL,
  count INTEGER NOT NULL,
  window_until INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER items_insert AFTER INSERT ON wishlist_items BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER items_update AFTER UPDATE ON wishlist_items BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER items_delete AFTER DELETE ON wishlist_items BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER categories_insert AFTER INSERT ON categories BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER categories_update AFTER UPDATE ON categories BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER categories_delete AFTER DELETE ON categories BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER appearance_insert AFTER INSERT ON appearance WHEN new.id='published' BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER appearance_update AFTER UPDATE ON appearance WHEN new.id='published' BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER decorations_insert AFTER INSERT ON decorations BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER decorations_update AFTER UPDATE ON decorations BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
--> statement-breakpoint
CREATE TRIGGER decorations_delete AFTER DELETE ON decorations BEGIN UPDATE public_revision SET revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=1; END;
