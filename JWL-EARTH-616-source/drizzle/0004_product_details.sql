ALTER TABLE wishlist_items ADD COLUMN original_price INTEGER CHECK(original_price >= 0);
--> statement-breakpoint
ALTER TABLE wishlist_items ADD COLUMN variant TEXT NOT NULL DEFAULT '' CHECK(length(variant)<=120);
