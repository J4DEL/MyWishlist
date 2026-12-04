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

Auto-fill combines Schema.org JSON-LD, scoped microdata, product-specific Open Graph and meta tags, and product records publicly embedded in page data. Keychron and NuPhy can also use Shopify's documented Ajax Product API after their product page loads. Retailer-provided currency and variant information determines which prices can be saved. Original price and variant are editable optional fields. Price refresh leaves saved values alone when the retrieved price, currency or variant cannot be verified.

### Compatibility checks

These results are from sample product URLs fetched through the lookup engine on December 4, 2026. Availability can vary by item, region and network.

| Result | Retailers and details |
| --- | --- |
| Verified working | LEGO Canada (Millennium Falcon and Wildflower Bouquet), IKEA Canada (ALEX drawer unit), Apple Canada (AirPods Pro 3), Costco Canada (Logitech MK540), Samsung Canada (Galaxy S26 Ultra), and Keychron (K2 with a selected variant). Each returned a title, image, and price with its currency. Keychron also returned the selected option and original price. |
| Partially working | UNIQLO Canada returned item name and image from the canonical page. Keychron without a variant returned name and image and withheld the price because the variants differed. |
| Blocked in the live test | Best Buy Canada and Adidas Canada returned HTTP 403. NuPhy returned HTTP 429. The backend stopped on each response. |
| Tested without success | The Nike Canada sample timed out. |
| Manual entry | Amazon Canada and US, Temu, AliExpress, Walmart, Etsy, eBay, and SHEIN have no enabled backend adapter. Amazon's Creators API requires an approved Associates account and qualifying sales. |
| Not tested | Indigo, Simons, Canada Computers, and Newegg have reviewed URL rules. Other Shopify and independent shops require an exact storefront entry and a successful live test. |

Amazon's [Creators API onboarding](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/onboarding/register-for-creators-api) and [Associates policies](https://associates.amazon.ca/help/operating/policies) describe access eligibility and permitted use. The Shopify adapter uses the [official Ajax Product API](https://shopify.dev/docs/api/ajax/reference/product).

### Lookup limits and diagnostics

The backend accepts exact HTTPS storefront hosts and product paths defined in `server/retailers.js`. Each redirect is checked against the same retailer, market and selected variant before it is followed. Shopify's same-store product endpoint uses a fixed path pattern. Arbitrary shop domains and shared hosting suffixes require review before they can become fetch targets.

Each lookup has a nine-second shared deadline. HTML reads are capped at 896 KiB, IKEA at 1.25 MiB for late structured data, and Shopify at 384 KiB for the page plus 128 KiB for the product response. Successful and partial results are cached for five minutes. Failed requests are cached for 45 seconds, or two minutes for access restrictions. The limits remain 24 uncached checks per minute and 200 per UTC day. The browser loads retailer-provided image URLs directly.

The dashboard distinguishes an unsupported store, access restrictions, HTTP failures, unsafe redirects, timeouts, and missing or malformed metadata. It also explains when a lookup found only part of the product or could not confirm a variant or price. Test results on production Cloudflare Workers Free are still pending. Large pages can hit its CPU limit.

### Future browser capture

An optional extension could use a click to read the product and selected option already visible in your browser, then open a review step in your signed-in J.WL dashboard. That could help when a permitted product page renders details in JavaScript or a backend fetch receives a different page. Chrome's [activeTab permission](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) grants temporary access to the focused tab after a user gesture. Capturing visible details would still depend on the retailer permitting that use.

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
| Retailer lookup and request boundaries | `server/products.js`, `server/retailers.js`, `server/productMetadata.js`, `server/productMarkup.js` |
| Storage, sessions and routes | `server/media.js`, `server/data.js`, `server/auth.js`, `server/index.js` |
| Database schema | `drizzle/` |
| Build and integration checks | `scripts/`, `npm run check` |

The integration checks exercise the built Worker with temporary SQLite and media storage, a KV binding test double, and controlled retailer responses. They verify owner authorization, request restrictions, manual overrides, conditional synchronization, and GIF byte preservation.
