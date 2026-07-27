## Quick start

### Prerequisites

- Node.js 22 (`>=22.13.0`)
- npm, using the committed lockfile

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript without emitting files |
| `npm run test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:e2e` | Run Playwright on desktop and mobile Chromium |
| `npm run check` | Run lint, type-check, unit/integration tests, and build |

Playwright needs its browser binary once per machine:

```bash
npx playwright install chromium
npm run test:e2e
```

With the development server running, inspect the catalogue API in another terminal:

```bash
curl http://localhost:3000/api/catalog
```

## Architecture

The app uses React 19 and strict TypeScript in a Next-compatible app structure, built and served through vinext/Vite.

| Area | Responsibility |
| --- | --- |
| `data/catalog.json` | Steps, products, variants, prices, shipping, and financing terms |
| `app/lib/catalog.ts` | Zod schemas, runtime validation, ordering, and catalogue queries |
| `app/lib/bundle-state.ts` | Reducer, normalization, review selectors, and pricing calculations |
| `app/lib/persistence.ts` | Versioned serialization, validation, and browser storage |
| `app/components/bundle-builder/BundleBuilderContainer.tsx` | Client boundary that connects the controller to the view |
| `app/components/bundle-builder/useBundleBuilderController.ts` | Reducer orchestration, persistence, browser effects, and semantic UI actions |
| `app/components/bundle-builder/view-model.ts` | Pure projection from domain state to render-ready UI data |
| `app/components/bundle-builder/presentation/` | Prop-driven, accessible visual components and motion |
| `app/api/catalog/route.ts` | Read-only JSON catalogue endpoint |
| `tests/` | Domain and React integration/accessibility coverage |
| `e2e/` | Desktop and mobile browser flows |

The reducer state is intentionally small:

```ts
{
  expandedStepId,
  quantities,
  activeVariantByProduct
}
```

Review groups, line totals, savings, financing, and selection counts are selectors derived from that state. They are not stored separately, which prevents the product cards and review from drifting out of sync.

The UI follows a container/presenter pattern. The controller is the only layer
that knows reducer action names or browser APIs. A pure view-model function
adapts domain state for rendering, and presentation components emit semantic
events through explicit callbacks. This one-way dependency flow keeps state
transitions centralized while allowing each visual section to be tested in
isolation.

### Variant keys

Each selectable line has a stable key:

```text
encodeURIComponent(productId)::encodeURIComponent(variantId)
```

A product without variants uses an empty suffix, for example `cam-unlimited::`. A variant product can therefore hold both `wyze-cam-v4::white = 1` and `wyze-cam-v4::black = 2`. They render as separate review lines but count as one distinct selected product. Encoding also keeps the key format unambiguous if future IDs contain reserved characters.

Quantities are clamped to the product maximum. Selecting an item in an `exclusiveGroup` removes its peers, which supports mutually exclusive plan choices without UI-specific branching.

## Catalogue, API, and fallback strategy

`data/catalog.json` is the single source of catalogue truth. It is parsed by Zod at module load, with checks for:

- valid ordered steps and populated sections;
- unique, kebab-case product and variant IDs;
- non-negative integer-cent prices and valid quantity limits;
- sale prices that do not exceed regular prices;
- local product-image paths; and
- official HTTPS Wyze product links.

The API route returns that same validated object and adds cache headers. The current browser UI deliberately imports the validated local catalogue, so the builder remains usable without a network request or API availability. The endpoint demonstrates the backend/API bonus while the bundled JSON is the deterministic fallback. If the catalogue later moves to a remote service, its response should be run through the same schema before use and fall back to the local fixture on failure.

Prices are stored as integer cents to avoid floating-point rounding errors.

## Persistence

“Save my system for later” writes to:

```text
wyze-bundle-builder:saved-system
```

The current payload shape is:

```json
{
  "version": 1,
  "state": {
    "expandedStepId": "cameras",
    "quantities": {
      "wyze-cam-v4::white": 1,
      "cam-unlimited::": 1
    },
    "activeVariantByProduct": {
      "wyze-cam-v4": "white"
    }
  }
}
```

Serialization normalizes the state and sorts record keys for stable output. Loading rejects malformed JSON, unsupported versions, unknown products or variants, invalid steps, non-integer quantities, and quantities outside their configured limits. A rejected or unavailable save safely leaves the Figma-seeded recommendation in place.

Storage is browser- and device-local; no customer data is sent to a server.

## Seeded recommendation and exact totals

The initial state matches the reference configuration:

| Product | Selection | Regular | Bundle |
| --- | ---: | ---: | ---: |
| Wyze Cam v4 | White × 1 | $35.98 | $27.98 |
| Wyze Cam Pan v3 | White × 2 | $57.98 | $47.98 |
| Cam Unlimited | × 1 | $12.99/mo | $9.99/mo |
| Wyze Sense Motion Sensor | × 2 | $59.98 | $59.98 |
| Wyze Sense Hub | × 1 | $29.92 | $0.00 |
| Wyze MicroSD Card (256GB) | × 2 | $41.96 | $41.96 |

| Summary | Amount |
| --- | ---: |
| One-time products, regular | $225.82 |
| One-time products, bundle | $177.90 |
| Monthly plan, regular | $12.99/mo |
| Monthly plan, bundle | $9.99/mo |
| Aggregate comparison shown by the prototype | $238.81 → $187.89 |
| Product savings shown in the review | $50.92 |
| Shipping | $5.99 → FREE |
| Savings including free shipping | $56.91 |
| Financing indicator | as low as $19.19/mo for 12 months |

The design’s aggregate comparison includes the first monthly plan charge alongside one-time hardware. A production checkout should present and bill recurring and one-time charges separately.

## Responsive and accessibility notes

- Desktop uses a two-column builder with a sticky review panel.
- At `980px` and below, the review stacks below the builder and a fixed total shortcut remains available.
- Additional breakpoints at `1180px`, `680px`, and `390px` keep cards and controls usable without horizontal overflow.
- Native buttons and radios provide keyboard interaction; accordion headers expose `aria-expanded` and `aria-controls`.
- Advancing a step transfers focus to the newly opened accordion header.
- Quantity controls have contextual accessible names, decorative icons are hidden, and status feedback uses a polite live region.
- Visible focus styles and `prefers-reduced-motion` support are included.
- Accordion height/fade transitions, rotating chevrons, staggered product
  reveals, and review-line enter/exit/reflow animations add polish without
  changing the interaction model.

Automated axe checks cover detectable accessibility issues in the rendered component. Color contrast is excluded from the jsdom rule run because jsdom has no layout engine, so it should remain part of visual/browser QA rather than being treated as certified by the unit test.

## Testing

- Domain tests verify seeded totals, reducer invariants, independent variants, distinct-product counts, review ordering, and corrupt-storage rejection.
- React Testing Library tests verify card/review synchronization, accordion focus, exact save/restore behavior, corrupt-storage fallback, checkout feedback, and axe results.
- Playwright exercises the full configure → synchronize → save → reload → advance → checkout flow.
- Playwright also checks the 1440px desktop layout and a Pixel 7 mobile layout, including horizontal overflow.
- CI runs `npm ci`, lint, type-check, Vitest, the production build, and the desktop/mobile Playwright suite on every push and pull request.

## Tradeoffs and known limitations

- Checkout is intentionally a confirmation message; there is no payment provider, cart backend, tax, or inventory reservation.
- The catalogue API and UI share a bundled JSON source. There is no database, CMS, or remote catalogue administration.
- Saved systems are local to one browser profile. There is no authentication, cloud synchronization, or cross-device restore.
- “Reset to the recommended system” resets the active UI state; save the reset state to overwrite an older persisted configuration.
- Product availability and prices are evaluation fixtures and must not be treated as current Wyze store data.
- The financing value is catalogue-provided display copy, not a lending calculation or offer.
- Automated browser coverage currently targets Chromium; Safari/WebKit and Firefox remain manual follow-up targets.
- The public demo link is pending deployment.

## Product imagery and attribution

Wyze product names, trademarks, outbound product links, and product imagery belong to Wyze Labs, Inc. The local product images are used only to reproduce the supplied design for this take-home evaluation. This project is not affiliated with or endorsed by Wyze and is not intended for commercial use.

## Next steps

1. Enable public reviewer access after explicit deployment approval and add visual-regression screenshots.
2. Connect a production catalogue/CMS while retaining schema validation and the local fallback.
3. Separate recurring and one-time checkout totals and integrate inventory, tax, and payment services.
4. Add account-backed saved systems with explicit persistence migrations.
5. Expand Playwright to Firefox/WebKit and add visual-regression and performance budgets.
