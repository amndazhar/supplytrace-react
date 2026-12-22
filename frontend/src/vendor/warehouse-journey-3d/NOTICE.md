# warehouse-journey-3d (vendored)

Source: https://github.com/hiobuy/warehouse-journey-3d. MIT License, Copyright (c) 2026 HioBuy. See [LICENSE](./LICENSE).

This folder holds the 3D warehouse scene from that project, adapted for the SupplyTrace Warehouse page ("3D order journey" view).

## What changed from upstream

- **Entry component:** `SupplyTraceJourney.tsx` replaces upstream `src/components/WarehouseExperience.tsx`. It:
  - renders inside a panel instead of full screen
  - only listens for keyboard shortcuts while the view is hovered or focused
  - drops Next.js (`next/dynamic` is now `React.lazy`)
  - tracks a real SupplyTrace purchase order instead of the scripted parcel PKG-572
- **`data/tracked.ts` (new):** says which order the package represents and the last stage it really reached. `components/WarehouseInterior.tsx` reads it, so the package stops at that stage and its tag shows the PO number.
- **`data/warehouse.ts`:**
  - the six stations are relabelled to the SupplyTrace flow: Receiving, Storage, Inspection, Reconciliation, Issue picking, Dispatch
  - the facility is renamed to Warehouse 1
  - the fictional destinations are replaced
- **`config/demo.ts`:** branding is SupplyTrace, with no environment variable.
- **`components/WarehouseArchitecture.tsx`:** the "Shenzhen" signage is replaced.
- **`journey3d.css`:** generated from upstream `src/app/globals.css`.
  - every selector is scoped under `.wj3d`
  - colliding classes are renamed with a `wj-` prefix (`topbar`, `brand`, `brand-mark`, `eyebrow`, `toast`)
  - page-level `html`/`body` rules are removed
  - viewport sizes are relative to the panel
- **`data/zoneInsights.ts` (removed):** the station cards show live SupplyTrace figures, built in `src/lib/orderJourney.js`.
- **Next.js `"use client"` directives:** removed.

Fonts (Manrope, DM Sans; SIL OFL) are in `frontend/public/fonts`.

Yard vehicles (trucks, tricycles, forklifts) and their timing are still upstream's illustrative animation. They are not SupplyTrace data.
