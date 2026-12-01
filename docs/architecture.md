# Architecture

A Node.js HTTP server serves a small browser application and a same-origin JSON endpoint. Node 24 executes the TypeScript service modules directly. The browser uses native DOM APIs and CSS. There is no build step or separate frontend server.

| Path | Responsibility |
| --- | --- |
| `src/client/index.html` | Search form, state regions, weather card, and gallery container |
| `src/client/app.js` | Form validation, city selection, request cancellation, and rendering |
| `src/client/styles.css` | Responsive form and two-column photo grid |
| `src/server/index.ts` | HTTP routing, static asset allowlist, response headers, and environment configuration |
| `src/server/wardrobe.ts` | Input validation, city selection, orchestration, and partial results |
| `src/server/providers.ts` | Provider clients, payload checks, timeouts, and attribution metadata |
| `src/server/weatherCodes.ts` | WMO labels and condition groups |
| `src/server/outfitQueryBuilder.ts` | Pure recommendation rules and search terms |
| `src/types.ts` | Shared server domain types |

## Interface hierarchy

- Search form with city, style, optional notes, and a conditional city selector
- Status and error regions
- Weather card with resolved city, conditions, and provider credit
- Outfit explanation and result status
- Photo grid with creator, source, and license
- Garment references from `src/server/photoReferences.ts` when live searches leave space

## Request flow

```mermaid
flowchart TD
  A[City, style, and notes] --> B[GET /api/wardrobe]
  B --> C[Open-Meteo geocoding]
  C --> D{City resolved?}
  D -->|No matches| E[Show city error]
  D -->|Several matches| F[Show city selector]
  F -->|Selected ID| B
  D -->|One match or selected ID| G[Open-Meteo current forecast]
  G --> H[WMO label and outfit query]
  H --> I[Pexels with a key, Wikimedia Commons otherwise]
  I -->|Fewer than four unique photos| J[Broader searches and handpicked photo references]
  I -->|Photos returned or API error| K[Render weather, guidance, and available photos]
  J --> K
  K --> L[Browser loads provider images]
```

Weather failures surface in the main error region. Image failures are shown beside the recommendation so the user can still read the weather and clothing guidance. A new request or an edit during loading aborts the pending browser fetch and prevents stale responses from updating the page.
