CREATE TABLE retired_media (
  url TEXT PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER items_image_insert BEFORE INSERT ON wishlist_items
WHEN EXISTS (SELECT 1 FROM retired_media WHERE url=new.image_url)
BEGIN SELECT RAISE(ABORT, 'JWL_RETIRED_MEDIA'); END;
--> statement-breakpoint
CREATE TRIGGER items_image_update BEFORE UPDATE OF image_url ON wishlist_items
WHEN EXISTS (SELECT 1 FROM retired_media WHERE url=new.image_url)
BEGIN SELECT RAISE(ABORT, 'JWL_RETIRED_MEDIA'); END;
--> statement-breakpoint
CREATE TRIGGER decoration_image_insert BEFORE INSERT ON decorations
WHEN EXISTS (SELECT 1 FROM retired_media WHERE url=new.asset_url)
BEGIN SELECT RAISE(ABORT, 'JWL_RETIRED_MEDIA'); END;
--> statement-breakpoint
CREATE TRIGGER decoration_image_update BEFORE UPDATE OF asset_url ON decorations
WHEN EXISTS (SELECT 1 FROM retired_media WHERE url=new.asset_url)
BEGIN SELECT RAISE(ABORT, 'JWL_RETIRED_MEDIA'); END;
--> statement-breakpoint
CREATE TRIGGER appearance_image_insert BEFORE INSERT ON appearance
WHEN EXISTS (SELECT 1 FROM retired_media WHERE url=json_extract(new.theme_settings,'$.background_image'))
BEGIN SELECT RAISE(ABORT, 'JWL_RETIRED_MEDIA'); END;
--> statement-breakpoint
CREATE TRIGGER appearance_image_update BEFORE UPDATE OF theme_settings ON appearance
WHEN EXISTS (SELECT 1 FROM retired_media WHERE url=json_extract(new.theme_settings,'$.background_image'))
BEGIN SELECT RAISE(ABORT, 'JWL_RETIRED_MEDIA'); END;
