# J.WL — EARTH-616 Wishlist

A public wishlist with a single-owner dashboard at `/admin`. Published items, categories, appearance, and decoration placement live in a database. Uploaded images live in private object storage and are served through the app.

## Run locally

Use Node.js 24 or newer. From this directory run:

```powershell
npm run check
npm run dev
```

Open `http://127.0.0.1:4173`. To create the local owner account, open `/admin` and enter the one-time setup code printed in the terminal. Choose an email and a password of at least 12 characters. The local database and images persist in `outputs/local-data/`.

To keep local sessions valid across server restarts, copy `.dev.vars.example` to `.dev.vars` and set a stable `SESSION_SECRET` of at least 32 characters. Generate separate random values for `SESSION_SECRET` and, if desired, `OWNER_SETUP_CODE` with `node -p "require('node:crypto').randomBytes(48).toString('base64url')"`. Keep `.dev.vars` private. Stop and restart the server to rebuild after editing source.

## Publish with ChatGPT Sites

1. Use the existing Sites project associated with this checkout. Its project ID is in `.openai/hosting.json`. For a separate project, replace the ID with the new project's ID and keep the `DB` and `BUCKET` bindings.
2. Set `SESSION_SECRET` as a runtime secret. Set `SITES_OWNER_EMAIL` to the email of the Sites owner account. Sites supplies the verified identity headers used during the first owner setup.
3. Run `npm run check` and sync this source with the Site's Git repository. Package the Worker build using the Sites source workflow. The Worker entry is `dist/server/index.js`; `drizzle/` contains the migrations Sites applies to its D1 database. Sites provisions the database and private R2 bucket from the manifest.
4. Set the Site audience to **Public** and publish the checked version. Use the HTTPS address returned by Sites as the visitor link.
5. Go to `/admin`, select **Verify with ChatGPT** using the Site owner's account, and create your dashboard password. Afterward, sign in with the same email and your dashboard password. Visitors can open the wishlist without an account.

## Host directly on Cloudflare Workers

For a deployment independent of Sites, sign in to your Cloudflare account with `npx wrangler login`. Enable R2 in that account if required, then create a D1 database and a private R2 bucket:

```powershell
npx wrangler d1 create jwl-wishlist
npx wrangler r2 bucket create jwl-wishlist-media
```

Create `wrangler.toml` in the project root. Replace `YOUR_DATABASE_ID` with the ID returned by D1 and use names that match the resources you created. The `nodejs_compat` flag supports the Worker's server-side password verification.

```toml
name = "jwl-earth-616"
main = "dist/server/index.js"
compatibility_date = "2026-12-03"
compatibility_flags = ["nodejs_compat"]
workers_dev = true

[[d1_databases]]
binding = "DB"
database_name = "jwl-wishlist"
database_id = "YOUR_DATABASE_ID"
migrations_dir = "drizzle"

[[r2_buckets]]
binding = "BUCKET"
bucket_name = "jwl-wishlist-media"
```

Use two independently generated random secrets. Then apply the migrations and deploy:

```powershell
npm run check
npx wrangler d1 migrations apply jwl-wishlist --remote
npx wrangler secret put SESSION_SECRET
npx wrangler secret put OWNER_SETUP_CODE
npx wrangler deploy
```

At the deployed HTTPS address, open `/admin` and use the private setup code to create the one owner account. The setup endpoint closes once that account exists. Remove the setup secret afterward with `npx wrangler secret delete OWNER_SETUP_CODE`. Keep `SESSION_SECRET` stable to preserve sessions. Leave `SITES_OWNER_EMAIL` empty outside Sites.

## Use Supabase Auth for the owner account

Either hosting path can use managed email and password authentication with Supabase. Create the owner in Supabase Auth, confirm their email, and disable public user sign-ups. Keep D1 and R2 as the wishlist's database and file storage. Set these runtime values:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | The project HTTPS URL on `supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | The project's `sb_publishable_` key |
| `SUPABASE_OWNER_ID` | The UUID of the one allowed Supabase Auth user |
| `SESSION_SECRET` | A separate application secret of at least 32 characters |

Once those values are set, sign in to `/admin` using the owner's Supabase credentials. For a local setup, use the same variable names in `.dev.vars`. Keep privileged Supabase keys out of this project. If changing the identity provider or owner on an existing installation, rotate `SESSION_SECRET` so previous dashboard sessions expire.

## Create and manage content

- **Wishlist** manages product information, notes, images, prices, categories, and rankings. **Settings** manages category names and order.
- **Appearance** previews edits. **Save draft** keeps them in the database for the owner. **Publish** makes them visible to visitors. **Restore EARTH-616** resets the design tokens and theme name in the preview. Publish to apply the reset.
- **Decorations** supports PNG, JPEG, GIF, and WebP up to 8 MB. Drag an image in the preview or select a position. Decorations stay in the side margins on wide screens. On smaller screens, decorations enabled for mobile appear in dedicated rows near the header or footer. The visitor's reduced-motion preference hides decorations that may animate.
- The public page uses Server-Sent Events to follow the database's published revision. The Worker checks the revision roughly every two seconds and clients reconnect and refresh when the connection drops. The live indicator shows when the displayed snapshot is synchronized.

## Source map

| Area | Files |
| --- | --- |
| Public layout and components | `client/app.js`, `client/layout.js`, `public/styles.css` |
| Wishlist cards, rankings, and filters | `client/wishlist.js` |
| Owner dashboard | `client/admin.js` |
| Themes and decoration positioning | `client/theme.js`, `client/decorations.js`, `shared/config.js` |
| Sessions and owner authorization | `server/auth.js`, `server/index.js` |
| Data, media, and updates | `server/data.js`, `server/validation.js`, `drizzle/` |
| Local development and verification | `scripts/`, `npm run check` |

The Worker authorizes admin operations before accessing private data or writing to D1 or R2. Only its server-side bindings can access storage. Public responses include only published appearance and visible decorations. The test suite exercises the actual Worker against SQLite and disk-backed media in a temporary directory. For new schema changes, append a migration and register it in `drizzle/meta/_journal.json`. After deploying, open the public page in a signed-out window and use a second window to verify that an item change appears automatically.
