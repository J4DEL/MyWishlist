# J.WL — EARTH-616 Wishlist

## Test the branch locally

From the repository root, use Node.js 24 or newer.

```powershell
git switch feature/product-autofill
cd JWL-EARTH-616-source
npm run check
npm run dev
```

Open `http://127.0.0.1:4173/admin` and sign in with your existing local account. The development server applies migrations to the database in `outputs/local-data/`. For a new database, use the one-time setup code printed by the server to create the local owner. To keep local sessions valid across server restarts, copy `.dev.vars.example` to `.dev.vars` and set a private random `SESSION_SECRET` of at least 32 characters.

1. Open **Add item** and enter the name, product link, price, currency, desire ranking and notes. The price and image are optional.
2. Add a product image by dropping it in the image field, pressing **Ctrl+V** or **Cmd+V** with an image copied, choosing a file, or entering an image URL. Review the preview before saving.
3. Use the same uploader in **Decorations**, then position the preview and save. The uploader accepts PNG, JPEG, WebP and GIF up to 8 MiB. Use the original GIF file through drag-and-drop or the file picker to retain its animation.
4. Open the public wishlist beside the dashboard and save an edit. A visible page checks for changes about every 20 seconds. A hidden tab checks when you return to it.

Existing items and media stay in their current storage. The migration journal retains earlier migrations for databases that already applied them.

## Deploy on Cloudflare Free after approval

Use a **Workers Free** account, a D1 database, a Workers KV namespace, and a `workers.dev` subdomain. Keep the account on Free and leave R2 and paid add-ons disabled. If onboarding presents a payment or upgrade step, stop there.

### 1. Create and bind the resources

Set up your `workers.dev` subdomain in Cloudflare's Workers & Pages dashboard. From the application directory, log in and create these resources if you haven't created them already:

```powershell
npx wrangler login
npx wrangler d1 create jwl-wishlist
npx wrangler kv namespace create jwl-wishlist-media
if (!(Test-Path wrangler.toml)) { Copy-Item wrangler.toml.example wrangler.toml }
```

Put the D1 database name and ID and the KV namespace ID in `wrangler.toml`. Keep the bindings named `DB` and `MEDIA` and keep `workers_dev = true`. The project ignores this local copy of the configuration. For an existing deployment, reuse its bindings so saved content stays in place.

### 2. Generate the owner credentials

The Free deployment uses a generated owner key in the existing password field. The Worker verifies a SHA-256 hash of a 48-byte random key. The local owner password still uses PBKDF2. This keeps public Worker sign-in within the intended Free-plan CPU budget.

Generate the key and its verifier in a private terminal. Save the key in your password manager.

```powershell
node -e "const c=require('node:crypto'); const key=c.randomBytes(48).toString('base64url'); console.log('Owner key',key); console.log('Verifier',c.createHash('sha256').update(key).digest('hex'))"
```

Generate a separate session secret with `node -p "require('node:crypto').randomBytes(48).toString('base64url')"`. Keep all credential values out of Git.

### 3. Verify the build locally

```powershell
npm run check
npx wrangler deploy --dry-run
```

The dry run prepares the Worker bundle without publishing it. Continue only when you are ready to launch.

### 4. Apply migrations and publish

Run the entire block only after approving launch. Wrangler's secret commands can publish a Worker version immediately. Enter the owner email, the SHA-256 verifier, and the separate session secret at the prompts.

```powershell
npx wrangler d1 migrations apply jwl-wishlist --remote
npx wrangler secret put FREE_OWNER_EMAIL
npx wrangler secret put FREE_OWNER_TOKEN_SHA256
npx wrangler secret put SESSION_SECRET
npx wrangler deploy
```

If Wrangler asks to create a Worker for the first secret, confirm the name in your config and keep the account on Free. The actual deployment prints the HTTPS `workers.dev` address.

### 5. Verify the live site

- Open the public URL in a signed-out window. At `/admin`, sign in with the owner email and enter the generated key in the password field.
- Save an item with a photo, then add an animated GIF decoration. Confirm that both display on the public page, including from another browser or device. KV propagation can delay new media between regions.
- Check an upload near the 8 MiB limit and inspect the Worker logs for CPU or quota errors. Verify that anonymous dashboard requests are refused and a visible public tab picks up a saved change within its normal polling interval.

A new D1 database starts with an empty wishlist. Add any existing local wishlist content and upload its images through the deployed dashboard. Keep the local SQLite file private because it also contains account data.

### Free limits

- The app accepts images up to 8 MiB, with a 512 MiB app-level limit for KV uploads. KV Free also has account-wide limits, including 1 GB of storage, 25 MiB per value, 100,000 reads per day and 1,000 writes per day.
- An unchanged visitor check reads one D1 revision row and returns an empty response. Visible tabs poll roughly every 20 seconds and back off on errors. Hidden tabs pause periodic checks.
- On the Free plan, requests or storage operations can fail once their included limits are reached.

See Cloudflare's [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [KV limits](https://developers.cloudflare.com/kv/platform/limits/), [KV consistency](https://developers.cloudflare.com/kv/concepts/how-kv-works/), [secrets](https://developers.cloudflare.com/workers/configuration/secrets/), and [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) documentation.

## Source map

| Area | Files |
| --- | --- |
| Public layout and synchronization | `client/app.js`, `client/layout.js`, `public/styles.css` |
| Owner dashboard and image upload | `client/admin.js`, `client/image-upload.js` |
| Storage, sessions and routes | `server/media.js`, `server/data.js`, `server/auth.js`, `server/index.js` |
| Database schema | `drizzle/` |
| Build and integration checks | `scripts/`, `npm run check` |

The tests exercise the built Worker with temporary SQLite and media storage plus a KV binding test double. They verify authorization, manual editing, legacy record preservation, request limits, conditional synchronization and GIF byte preservation.
