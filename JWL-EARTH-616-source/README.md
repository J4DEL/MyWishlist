# J.WL — EARTH-616 Wishlist

## Test the branch locally

From the repository root, use Node.js 24 or newer.

```powershell
git switch feature/product-autofill
cd JWL-EARTH-616-source
npm run check
npm run dev
```

Open `http://127.0.0.1:4173/admin` and sign in with your existing local account. The development server applies new migrations to the existing database in `outputs/local-data/`. For a fresh database, use the one-time setup code printed by the server to create the local owner. To keep local sessions valid across restarts, copy `.dev.vars.example` to `.dev.vars` and set a stable random `SESSION_SECRET` of at least 32 characters.

1. Open **Add item**, paste a direct product URL, and click **Auto-fill**. Review the returned details before saving. Each field is editable. An unsupported link leaves the form available for manual entry.
2. Open a saved item and click **Refresh price**. The price and currency save immediately, and the last successful check appears below the price controls. The timestamp represents when the retailer was checked, including when the result comes from the five-minute cache.
3. To keep your own price, edit it, select **Keep manual price**, and save. **Refresh all prices** checks unlocked items, reports unavailable prices, and stops at the lookup limit. The name, image and availability stay editable and are preserved by price refresh.
4. Keep the public wishlist open in a second tab or window and save an edit. A visible page checks the revision about every 20 seconds and checks immediately when you return to a hidden tab.
5. In **Decorations**, upload a GIF and verify it animates on the public page with reduced motion turned off.

## Retailer support

Auto-fill reads public Schema.org Product JSON-LD. The allowed hosts are `www.apple.com`, `www.bestbuy.ca`, `www.ikea.com`, `www.lego.com`, `www.indigo.ca`, `www.simons.ca`, and `www.uniqlo.com`. Actual support varies by product, region and retailer. Redirects, blocked requests, pages that require JavaScript, missing structured data and ambiguous variant prices fall back to manual entry. Use the final retailer URL from your browser when a pasted link redirects.

Lookups use a six-second deadline, inspect the first 256 KiB of HTML, cache results for five minutes, and limit uncached checks to 24 per minute and 200 per UTC day. Bulk refresh runs one item at a time when you request it. The browser loads retailer-provided image URLs directly.

## Deploy on Cloudflare Free after approval

Use a Cloudflare **Workers Free** account and a `workers.dev` subdomain. The required resources are a Worker, a D1 database and a Workers KV namespace. Keep the account on Free and leave R2 and paid add-ons disabled. If onboarding presents a payment or upgrade step, stop there. The app can return errors if the Free daily quotas are exhausted.

### Create and bind the resources

From the application directory:

```powershell
npx wrangler login
npx wrangler d1 create jwl-wishlist
npx wrangler kv namespace create jwl-wishlist-media
Copy-Item wrangler.toml.example wrangler.toml
```

Use the name and ID of the D1 database and the KV namespace ID in the copied file. Keep the bindings named `DB` and `MEDIA`. Keep `workers_dev = true`. The template contains placeholder IDs and the Free authentication mode. The copied config is ignored by Git. If Wrangler already created a config while provisioning, use the template's entries in that config.

### Configure the owner

The Free deployment uses a generated owner access key in the existing password field. The Worker verifies a SHA-256 hash of a 48-byte random key. The existing 600,000-iteration PBKDF2 password verifier is still used for local accounts. The generated key avoids running that password verifier inside the Free Worker's 10 ms CPU budget.

Generate a key and its verifier in a private terminal and save the key in your password manager:

```powershell
node -e "const c=require('node:crypto'); const key=c.randomBytes(48).toString('base64url'); console.log('Owner key',key); console.log('Verifier',c.createHash('sha256').update(key).digest('hex'))"
```

Run the following commands. Enter the values at the prompts, and generate the session secret separately with `node -p "require('node:crypto').randomBytes(48).toString('base64url')"`. If Wrangler asks to create the Worker for its first secret, confirm only for the intended Worker on the Free plan.

```powershell
npm run check
npx wrangler d1 migrations apply jwl-wishlist --remote
npx wrangler secret put FREE_OWNER_EMAIL
npx wrangler secret put FREE_OWNER_TOKEN_SHA256
npx wrangler secret put SESSION_SECRET
npx wrangler deploy
```

At the resulting HTTPS URL, open `/admin` and enter your chosen email and the generated owner key. Save the verifier and session secret only as Worker secrets. The hosted setup route stays closed. Changing the configured owner key invalidates old sessions.

The new D1 database starts empty. Add existing wishlist content through the deployed dashboard and re-upload local images there. Keep the local SQLite file private. It contains account data as well as wishlist data. Existing installations can keep a legacy `BUCKET` binding while replacing old files through the dashboard. New Free installations need only the KV binding.

### Free limits

- Uploads remain binary PNG, JPEG, GIF or WebP. The app caps each file at 8 MiB and the app's KV uploads at 512 MiB. KV Free also has account-wide limits, including 1 GB of storage, 25 MiB per value, 100,000 reads and 1,000 writes per day. New images can take about a minute or longer to become visible in another region.
- An unchanged visitor check reads a single D1 revision row and returns an empty response. Hidden tabs stop making periodic checks. Active tabs continue at roughly 20-second intervals and back off on errors.
- Free limits are shared across the account. At the documented quotas, the app can become temporarily unavailable. The Worker starts with an empty wishlist and contains no paid API dependencies.

See Cloudflare's [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [KV limits](https://developers.cloudflare.com/kv/platform/limits/), [KV consistency](https://developers.cloudflare.com/kv/concepts/how-kv-works/), and [workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) documentation.

## Source map

| Area | Files |
| --- | --- |
| Public layout and synchronization | `client/app.js`, `client/layout.js`, `public/styles.css` |
| Owner dashboard | `client/admin.js` |
| Retailer lookup and request boundaries | `server/products.js` |
| Storage, sessions and routes | `server/media.js`, `server/data.js`, `server/auth.js`, `server/index.js` |
| Database schema | `drizzle/` |
| Build and integration checks | `scripts/`, `npm run check` |

The integration checks exercise the built Worker with temporary SQLite and media storage, a KV binding test double, and controlled retailer responses. They verify owner authorization, request restrictions, manual overrides, conditional synchronization, and GIF byte preservation.
