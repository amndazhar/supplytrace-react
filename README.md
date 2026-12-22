# SupplyTrace (React)

React port of `prototypes/supply_trace_complete_prototype.html`, with the same design, layout and behaviour.

## Structure

```
supplytrace-react/
├── frontend/          React + Vite app (port 5173)
│   └── src/
│       ├── components/    Sidebar, Topbar, shared UI pieces
│       ├── lib/           metric + warehouse helpers
│       ├── state/         navigation state (tabs, detail pages, Back history, refresh restore)
│       ├── workspaces/    one file per sidebar page
│       └── styles.css     CSS copied verbatim from the prototype
├── backend/           Express API (port 4000)
│   └── src/
│       ├── server.js
│       └── routes/        /api/health, /api/<collection>
└── shared/
    └── data.js        seed data, used by both frontend and backend
```

## Run

```bash
npm install        # once, from this folder (installs frontend + backend)
npm run dev        # starts API on :4000 and web app on :5173
```

Open http://localhost:5173

Other scripts: `npm run dev:frontend`, `npm run dev:backend`, `npm run build`, `npm start` (API only).

## 3D order journey (Warehouse page)

The Warehouse page has a **2D map / 3D order journey** toggle. The 3D view is adapted from
[warehouse-journey-3d](https://github.com/hiobuy/warehouse-journey-3d) (MIT, HioBuy) and lives in
`frontend/src/vendor/warehouse-journey-3d/`. That folder's `NOTICE.md` lists the changes from upstream.

Pick a purchase order and its package travels to the stage its records say it has reached:

Receiving → Storage → Inspection → Reconciliation → Issue picking → Dispatch

The mapping lives in `frontend/src/lib/orderJourney.js`. A PO detail page also has a "View in 3D warehouse" button.

## API

`GET /api` lists every endpoint, for example `/api/suppliers`, `/api/purchase-orders`, `/api/pipeline-overview`.
The Vite dev server proxies `/api/*` to the backend. The frontend still reads `shared/data.js` directly, as the
prototype did; switching it to fetch from the API is the next step.

## shadcn/ui + Tailwind (scoped)

`frontend` has a shadcn-style setup for new components: `components.json`, `src/components/ui/`, and `cn()` in `src/lib/utils.ts`. Tailwind v4 runs through `@tailwindcss/vite`, and `src/tailwind.css` is set up so it can't change the prototype's look:

- **No preflight (global reset).** The prototype's `styles.css` renders exactly as before.
- **Utilities are only built from `src/components/ui`.** Add an `@source` line in `tailwind.css` for any other folder that starts using Tailwind classes.
- **Colour tokens (`bg-card`, `text-muted-foreground`, …) use the prototype palette.**

`@/components/ui/*` and `@/lib/utils` point at `src/`. Every other `@/…` import still points at the vendored 3D scene.

To add more shadcn components, run `npx shadcn@latest add <name>` from `frontend/`. Check what it writes, because the CLI may try to edit `tailwind.css`.

The purchase-order line items use `components/ui/table-3.tsx`.