# Rand Price Checker

A mobile-first web app for checking what US store prices cost in South African rand, using a live USD→ZAR exchange rate. It installs to your phone's home screen and works offline.

Live at **https://pricechecker.frederikbosman.co.za** (once DNS and GitHub Pages are set up, see below).

- Six conversions: `$ → R`, `$/lb → R/kg`, `$/oz → R/100g`, `$/gal → R/L`, `$/fl oz → R/100ml`, `R → $`
- US sales tax chips, a pack-size helper ("$4.99 for 12 oz"), and recent conversions
- Live rate from free, keyless APIs with automatic fallback, saved for offline use
- Manual rate override (for your bank's or card's rate) and a card-fee markup

Built with React, TypeScript, Vite, TanStack Query and vite-plugin-pwa. It is a static site with no backend, accounts, analytics or cookies.

## Setup (GitHub Pages + custom domain)

1. Create a GitHub repo (for example `rand-price-checker`) and push this project to `main`:
   ```sh
   git add -A
   git commit -m "Rand Price Checker"
   gh repo create rand-price-checker --public --source . --push
   # or: git remote add origin git@github.com:<username>/rand-price-checker.git && git push -u origin main
   ```
2. In the repo, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Add a DNS record at your DNS provider for `frederikbosman.co.za`:

   | Type  | Name           | Value                  |
   | ----- | -------------- | ---------------------- |
   | CNAME | `pricechecker` | `<username>.github.io` |

4. In **Settings → Pages → Custom domain**, enter `pricechecker.frederikbosman.co.za` and save. When the certificate is issued (this can take a while), tick **Enforce HTTPS**. The service worker and installability need HTTPS.
5. Push, or run the workflow by hand from the **Actions** tab. When it finishes, open https://pricechecker.frederikbosman.co.za.
6. Install it on your phone:
   - **iOS (Safari):** Share → **Add to Home Screen**
   - **Android (Chrome):** ⋮ → **Install app**

Open the app once while online. After that it opens and converts in airplane mode, using the last saved rate (marked "offline").

### Custom domain vs `github.io/<repo>/`

The app is served from the root of the custom domain, so:

- `public/CNAME` contains `pricechecker.frederikbosman.co.za`
- the workflow builds with `VITE_BASE: /`

To serve from `https://<username>.github.io/<repo>/` instead, delete `public/CNAME` and set `VITE_BASE: /${{ github.event.repository.name }}/` in `.github/workflows/deploy.yml`.

## Local development

```sh
npm install
npm run dev            # dev server
npm test               # unit + component tests (vitest run)
npm run test:watch     # tests in watch mode
npm run lint           # oxlint
npm run typecheck      # tsc -b --noEmit
npm run format         # prettier
```

To test the production build and the service worker:

```sh
npm run build && npm run preview
```

To test under a sub-path the way `github.io/<repo>/` serves it, set the same base for **both** commands:

```sh
VITE_BASE=/rand-price-checker/ npm run build
VITE_BASE=/rand-price-checker/ npm run preview   # http://localhost:4173/rand-price-checker/
```

Requires Node 22.12+ (CI uses Node 24 LTS, see `.nvmrc`).

To regenerate the icons in `public/icons/` (an "R" on the accent colour), run `npm run icons`.

## Exchange rate providers

The providers are tried in order, and the first valid answer wins. A rate is valid when it is a finite number between 5 and 50. Each provider has a 5-second timeout.

| #   | Provider                                                                     | Endpoint                                                                              | Rate field  |
| --- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------- |
| 1   | [Frankfurter](https://frankfurter.dev) (European Central Bank data)         | `https://api.frankfurter.dev/v1/latest?base=USD&symbols=ZAR`                          | `rates.ZAR` |
| 2   | [ExchangeRate-API](https://www.exchangerate-api.com) open access             | `https://open.er-api.com/v6/latest/USD`                                               | `rates.ZAR` |
| 3   | [fawazahmed0 currency-api](https://github.com/fawazahmed0/exchange-api) (CDN) | `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json` | `usd.zar`   |

All three were checked on 3 Dec 2026: each was live, sent `Access-Control-Allow-Origin: *` and returned the shape above. ExchangeRate-API requires attribution, which is in the footer.

The last good rate is saved in `localStorage` (`rpc:lastRate`) and shown immediately on open while a refresh runs in the background. The rate refreshes when it is more than an hour old, when the app regains focus and when the network comes back. If there is no network and no saved rate, the app asks you to enter a rate yourself. It never falls back to a hard-coded rate.

### Changing a provider

Edit the `PROVIDERS` list in [`src/lib/rates.ts`](src/lib/rates.ts). Each entry is `{ id, label, url, parse(json) }`. The provider must be free, keyless and CORS-enabled, because everything in a static site is public. If you add a new host, also add it to `RATE_API_HOSTS` in that file and to `RATE_API_PATTERN` in [`vite.config.ts`](vite.config.ts), so the service worker caches its responses for offline use.

## Project layout

```
src/
  main.tsx              QueryClientProvider, update banner
  App.tsx               the single screen
  components/           ModeTabs, PriceInput, ResultTag, RateBar, RateSheet,
                        TaxChips, PackHelper, RecentList, UpdateBanner
  hooks/                useExchangeRate (TanStack Query), usePersistentState (localStorage)
  lib/                  pure logic, no React or DOM:
    convert.ts          unit constants, the ConversionMode[] table, formulas
    format.ts           parsing ("4,99" / "4.99") and "R 1 234.56" formatting
    rates.ts            providers, fetchWithFallback, validation
    tax.ts, history.ts  sales tax and recent-list helpers
```

To add a conversion mode, add one entry to `MODES` in `src/lib/convert.ts`.

All saved settings use the `rpc:` prefix in `localStorage`: mode, input, tax, manual rate, card fee, history and pack unit.

## Deployment

`.github/workflows/deploy.yml` runs on every push to `main` (and on demand). It runs lint, type-check and tests, then builds and deploys to GitHub Pages. Any failure blocks the deploy. After a deploy, open copies of the app show an "Update available — Reload" banner.
