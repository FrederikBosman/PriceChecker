# Rand Price Checker — Build Spec (React)

A mobile-first **React** web app for checking what US store prices cost in South African rand, using a **live USD→ZAR exchange rate pulled from an API**. It is built with Vite, hosted on GitHub Pages and deployed with GitHub Actions, and it can be installed on a phone home screen and used offline.

You (the coding agent) should build the whole app, the tests and the deployment workflow from this spec. If the spec is silent on something, pick the simplest option that works well on a phone in a store.

---

## 1. Goals

1. **Fast in a store.** Open the app, tap a conversion, type a price and see the answer, all in under 3 seconds with one hand.
2. **Live exchange rate from an API.** Fetch the USD→ZAR rate automatically on open. Keep working offline using the last rate it saved.
3. **Installable PWA.** Add-to-home-screen on iOS Safari and Android Chrome, full-screen standalone mode, works with no signal.
4. **Zero-maintenance hosting.** A static build on GitHub Pages, deployed automatically on every push to `main`.

## 2. Non-goals

- No accounts, backend, analytics, ads or cookies.
- No API keys or secrets. The rate APIs must be free and keyless, because everything in a static site is public.
- No UI component libraries or CSS frameworks. Use plain CSS (CSS Modules or a single stylesheet) to keep the bundle small.
- No currencies other than USD and ZAR in v1. Structure the code so adding more later is easy.

## 3. Tech stack

| Concern | Choice |
|---|---|
| Framework | **React 18+** with **TypeScript** (strict) |
| Build tool | **Vite** (`npm create vite@latest -- --template react-ts`) |
| Server state / fetching | **TanStack Query** (`@tanstack/react-query`) for the rate: caching, retries, refetch on focus |
| PWA | **vite-plugin-pwa** (Workbox under the hood) |
| Tests | **Vitest** + **@testing-library/react** + **jsdom** |
| Lint / format | ESLint (Vite's default config) + Prettier |
| Node | 20 LTS |

Use the latest stable versions at build time.

### 3.1 GitHub Pages compatibility (important)

GitHub Pages serves static files from a sub-path (`https://<user>.github.io/<repo>/`), so:

- Set `base: '/<repo-name>/'` in `vite.config.ts`. Read it from an env var with a sensible default, so a local build and a custom domain still work:
  ```ts
  base: process.env.VITE_BASE ?? '/rand-price-checker/'
  ```
- **No client-side router** is needed: it's a single screen. If one is ever added, use `HashRouter`, because GitHub Pages has no SPA fallback for deep links.
- All asset references go through Vite (imports or `public/`), so the base path is applied automatically.
- The PWA manifest `start_url` and `scope` must equal the base path. vite-plugin-pwa handles this when `base` is set.

## 4. Features

### 4.1 Conversion modes

Show the modes as a horizontally scrollable row of pill tabs at the top. Remember the last mode used.

| Mode | Input | Primary output | Secondary line |
|---|---|---|---|
| Dollar → Rand | `$` | `R` | — |
| $/lb → R/kg | `$ per lb` | `R per kg` | `$X/kg · RY/lb` |
| $/oz → R/100g | `$ per oz` | `R per 100 g` | `R per kg` |
| $/gal → R/L | `$ per gallon` | `R per litre` | `$ per litre` |
| $/fl oz → R/100ml | `$ per fl oz` | `R per 100 ml` | `R per litre` |
| Rand → Dollar | `R` | `$` | — |

Define the modes as a typed config array (`ConversionMode[]`), so adding a mode is one entry. Put the conversion constants (exact) in `src/lib/convert.ts`:

- 1 lb = 0.45359237 kg
- 1 oz = 28.349523125 g
- 1 US gal = 3.785411784 L
- 1 US fl oz = 29.5735295625 ml

Formulas (`r` = rand per 1 USD):

- R/kg = ($/lb × r) / 0.45359237
- R/100g = ($/oz × r × 100) / 28.349523125
- R/L = ($/gal × r) / 3.785411784
- R/100ml = ($/fl oz × r × 100) / 29.5735295625

### 4.2 Price entry

- Use a **native `<input type="text" inputmode="decimal">`**, so the phone shows its own number pad. Do not build a custom on-screen keypad.
- Focus the input automatically when the app opens and when the mode changes.
- Accept `.` or `,` as the decimal separator. Ignore anything that isn't a number.
- Font size must be at least 16px, so iOS doesn't zoom in on focus.
- Add a large **clear (×)** button inside the field.
- Recalculate on every keystroke (derived state, no "Convert" button).

### 4.3 Pack-size helper (collapsed by default)

A "Price for a pack" section. The user enters a total price plus a package size in lb, oz, fl oz, gal or count. The app shows the rand total and the rand per kg, litre or item. This is for comparing items like "$4.99 for 12 oz" against South African shelf prices.

### 4.4 Sales tax

- Chips: **None, 6%, 7%, 8%, 9%, Custom**. Custom opens a small number input.
- When a tax rate is selected, the result label says "incl. X% tax".
- Remember the last choice. Hide the chips in Rand → Dollar mode.

### 4.5 Exchange rate — pulled from an API

This is the core data feature. Implement it in `src/lib/rates.ts` (pure fetch logic) and a `useExchangeRate()` hook built on TanStack Query.

**Providers.** Use free, keyless, CORS-enabled APIs. Try them in order and stop at the first one that works:

| # | Provider | Endpoint | Rate field | Notes |
|---|---|---|---|---|
| 1 | **Frankfurter** (European Central Bank data) | `https://api.frankfurter.dev/v1/latest?base=USD&symbols=ZAR` | `rates.ZAR` | Updates once each working day |
| 2 | **ExchangeRate-API** open access | `https://open.er-api.com/v6/latest/USD` | `rates.ZAR` | Updates daily. Requires attribution, which goes in the footer: "Rates by ExchangeRate-API" |
| 3 | **fawazahmed0 currency-api** (jsDelivr CDN) | `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json` | `usd.zar` | Last-resort fallback |

- **Before writing the code, call each endpoint and confirm** it is live, sends CORS headers and returns the response shape above. If one has changed or disappeared, replace it with another free, keyless, CORS-enabled source and update this table in the README.
- Define each provider as an object `{ id, label, url, parse(json): number }`, so a provider can be swapped by editing one entry.
- **Validation:** reject any parsed rate that isn't a finite number between 5 and 50, and fall through to the next provider.
- Use a 5-second timeout for each provider, through `AbortController`.

**Caching and refresh**
- TanStack Query settings: `staleTime` 1 hour, `retry` 1, `refetchOnWindowFocus: true` (so the rate refreshes when you reopen the app in a store), `refetchOnReconnect: true`.
- Save the last good result `{ rate, providerId, providerLabel, fetchedAt }` to `localStorage`. Use it as the query's `initialData`, so the UI shows a rate immediately, even offline, while a refresh runs in the background.

**Rate bar UI** (under the header)
- Normal: `$1 = R16.52 · updated 2 h ago · ECB`, with a ↻ refresh button that shows a spinner while fetching.
- Offline or all providers failed: use the saved rate, labelled `offline — last updated 3 Dec`. If it is more than 7 days old, show it in a warning colour.
- First run with no network and nothing saved: show a friendly empty state asking the user to enter a rate manually. **Never silently use a hard-coded rate.**

**Manual override and card fee**
- Tapping the rate opens a small sheet where the user can enter their own rate (for example their bank's or card's rate). It stays until the user taps "Use live rate". Show a clear "manual" badge while it is active.
- Card fee markup (default 0%): added on top of whichever rate is in use, to model foreign transaction fees. If it is set, show it in the rate bar.
- Effective rate = (manual rate ?? API rate) × (1 + fee%).

### 4.6 Result display

- One large, high-contrast result "price tag", at least 44px font for the main number, using `R 1 234.56` formatting (`Intl.NumberFormat('en-ZA')`).
- Show the secondary line (see table) underneath in a smaller font.
- Tapping the result copies it to the clipboard and shows a brief "Copied" toast.
- Never show `NaN`, `Infinity` or a negative value. Empty input shows `R 0.00`, dimmed.

### 4.7 Recent conversions (nice to have)

Keep the last 10 conversions (mode, input, output, time) in `localStorage`. Show them in a collapsible "Recent" list. Tapping an entry loads it back in. Include a "Clear history" button.

## 5. State & persistence

- Keep UI state (mode, input, tax, manual rate, fee, history) in React state. Persist it through a small `usePersistentState(key, default)` hook that wraps `localStorage` in try/catch, so storage can be unavailable (for example in private mode) without breaking the app.
- Use the `rpc:` prefix for every storage key.
- No global state library is needed. Use context only if prop drilling becomes awkward.

## 6. UX & visual design

- One column, max width about 520px, centered. Put everything important within thumb reach. Treat the bottom half of the screen as prime space.
- Respect safe areas: `viewport-fit=cover` plus `env(safe-area-inset-*)` padding.
- Support light and dark themes through `prefers-color-scheme`. Both themes must meet WCAG AA contrast.
- All tap targets at least 44×44px. Show visible focus styles. Give tabs proper `role="tablist"` / `aria-selected`.
- Respect `prefers-reduced-motion`.
- Suggested look: white or near-black background, dark ink, one warm accent (for example yellow `#FFD84A`) used only for the result tag. Use a system font stack, so no font has to load from a network.
- Lighthouse targets on mobile: **Performance ≥ 95, Accessibility ≥ 95, Best Practices ≥ 95, PWA installable**. Keep the JS bundle under about 80 KB gzipped.

## 7. PWA (vite-plugin-pwa)

- `registerType: 'prompt'`. When a new version is waiting, show a small "Update available — reload" banner, using `useRegisterSW` from `virtual:pwa-register/react`.
- Manifest: name "Rand Price Checker", short_name "Rand", `display: standalone`, theme and background colours, and icons at 192, 512 and 512 maskable. Generate simple icons (an "R" on the accent colour) into `public/`.
- Add `apple-touch-icon` (180×180) and the iOS meta tags in `index.html`.
- Workbox:
  - Precache the built app shell.
  - Add `runtimeCaching` for the rate API hosts with a `NetworkFirst` strategy, a 5-second network timeout and a 7-day expiry, so the last API response is available offline as well as the `localStorage` copy.
- The app must load and convert in airplane mode once it has been visited a single time.

## 8. Project structure

```
/
├── index.html
├── vite.config.ts          # base path, PWA plugin, vitest config
├── tsconfig*.json
├── package.json
├── public/
│   └── icons/…
├── src/
│   ├── main.tsx            # QueryClientProvider, SW registration
│   ├── App.tsx
│   ├── styles.css
│   ├── components/
│   │   ├── ModeTabs.tsx
│   │   ├── PriceInput.tsx
│   │   ├── ResultTag.tsx
│   │   ├── RateBar.tsx
│   │   ├── RateSheet.tsx   # manual rate + card fee
│   │   ├── TaxChips.tsx
│   │   ├── PackHelper.tsx
│   │   ├── RecentList.tsx
│   │   └── UpdateBanner.tsx
│   ├── hooks/
│   │   ├── useExchangeRate.ts
│   │   └── usePersistentState.ts
│   └── lib/
│       ├── convert.ts      # pure: constants, modes, formulas
│       ├── format.ts       # pure: parsing & en-ZA formatting
│       └── rates.ts        # pure: providers, fetchWithFallback, validation
├── src/**/*.test.ts(x)
├── .github/workflows/deploy.yml
└── README.md
```

Keep everything in `src/lib/` free of React and DOM code.

## 9. Tests (Vitest)

- `npm test` runs `vitest run`. `npm run test:watch` runs it in watch mode.
- Required cases:
  - **convert.ts:** every formula, checked against hand-computed values. For example, $1/lb at r=16.50 must give R36.38/kg, to within ±0.01.
  - **format.ts:** parsing `"4,99"`, `"4.99"`, `""`, `"."`, `"abc"` and very large numbers. `en-ZA` output format.
  - **rates.ts** (mock `fetch`): provider 1 succeeds; provider 1 fails and provider 2 succeeds; every provider fails, which returns a typed error; an out-of-range rate is rejected; the timeout path.
  - **Components (RTL):** typing a price updates the result; switching modes changes the labels and value; a manual rate overrides the API rate; tax chips change the result; the offline label appears when the query errors but a saved rate exists.
- CI also runs `npm run lint` and `tsc --noEmit`.

## 10. GitHub Actions → GitHub Pages

Create `.github/workflows/deploy.yml`:

- Triggers: `push` to `main`, plus `workflow_dispatch`.
- Permissions: `contents: read`, `pages: write`, `id-token: write`.
- Concurrency group `pages`, with `cancel-in-progress: false`.
- **Job `build`:**
  1. `actions/checkout@v4`
  2. `actions/setup-node@v4`, with `node-version: 20` and `cache: npm`
  3. `npm ci`
  4. `npm run lint`, then `npx tsc --noEmit`, then `npm test`
  5. `npm run build`, with env `VITE_BASE: /${{ github.event.repository.name }}/`, so the base path always matches the repo name
  6. `actions/configure-pages@v5`
  7. `actions/upload-pages-artifact@v3`, with `path: dist`
- **Job `deploy`** (`needs: build`), with environment `github-pages` and its URL taken from the deployment output: `actions/deploy-pages@v4`.
- Use the latest major versions of these actions available at build time, if they are newer than the ones listed.
- Any failure in lint, type-check or tests blocks the deploy.

## 11. Setup steps for the human (put these in the README)

1. Create a GitHub repo, for example `rand-price-checker`, and push to `main`.
2. In the repo, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Push. Wait for the workflow to finish. The site is then at `https://<username>.github.io/rand-price-checker/`.
4. On the phone, open the URL.
   - iOS: Share → **Add to Home Screen**.
   - Android: ⋮ → **Install app**.

Also add these to the README:
- **Local dev:** `npm install`, then `npm run dev`. To test the production build and service worker, run `npm run build`, then `npm run preview`.
- **Changing the rate provider:** edit the provider list in `src/lib/rates.ts`.
- **Custom domain:** set `VITE_BASE=/` in the workflow and add a `public/CNAME` file.

## 12. Acceptance checklist

- [ ] The live rate loads from the API on first open and shows its source and age. The fallback provider is used when the first one fails.
- [ ] All six conversion modes give correct results. Unit and component tests pass in CI.
- [ ] In airplane mode, the app opens from the home screen and converts with the saved rate, marked "offline".
- [ ] The manual rate override and the card fee markup work and survive a reload.
- [ ] The tax chips work. The last mode, tax and rate settings are remembered.
- [ ] No horizontal scrolling at 360px width. All tap targets are at least 44px. Light and dark themes both read well.
- [ ] Installable on iOS and Android, with correct icons and standalone display.
- [ ] Works under `/<repo-name>/` on GitHub Pages. No 404s for assets, the manifest or the service worker.
- [ ] A push to `main` lints, type-checks, tests, builds and then deploys to Pages. A failure blocks the deploy.
- [ ] After a new deploy, the "Update available" banner appears on the next visit.
- [ ] The README covers setup, local development and how to change the rate provider.

## 13. Working instructions for the agent

1. Scaffold with Vite's `react-ts` template, then add the dependencies.
2. Build in this order:
   - Check that the rate API endpoints work.
   - `lib/convert.ts` + tests
   - `lib/format.ts` + tests
   - `lib/rates.ts` + tests
   - The hooks
   - The components
   - The PWA config
   - The workflow
   - The README
3. Run `npm test` after each module.
4. Run `npm run build && npm run preview` with `VITE_BASE` set to the repo path, and check the app at a 375px viewport width before committing.
5. Make small commits with clear messages.
6. Don't push or create the GitHub repo unless the user asks. Tell the user the exact commands to run instead.