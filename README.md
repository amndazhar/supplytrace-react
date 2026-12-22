<div align="center">

# ✳ SupplyTrace

**A procurement and warehouse tracking app that follows every order from purchase to dispatch, including through a 3D warehouse.**

[Getting started](#getting-started) · [Project structure](#project-structure) · [3D order journey](#3d-order-journey) · [API](#api)

<img src="docs/preview.gif" alt="SupplyTrace: a tour of the overview, procurement pipeline, purchase orders, shipments, receiving, inventory, warehouse and performance pages" width="800" />

<br /><br />

<img src="docs/purchase-order.png" alt="Purchase order detail with line-item table and linked records" width="49%" />
<img src="docs/warehouse-table.png" alt="Warehouse table view of orders and their stages" width="49%" />

</div>

## Overview

SupplyTrace brings purchasing, receiving and stock into **one connected view**:
- purchase orders link to their shipments, delivery orders and goods received notes
- reconciliation and exceptions show where an order is held up and what to do next
- inventory, warehouse occupancy and supplier performance read from the same records
- the Warehouse page shows **where each order is**, in a 3D scene or a plain table

It's a React port of the SupplyTrace HTML prototype, with the same design, layout and behaviour. The code is split into a **frontend**, a **backend** and **shared** seed data, ready for the frontend to move onto the API.

## Tech stack

- **React 19** + **Vite 8**
- **Plain CSS** carried over from the prototype, plus **Tailwind v4** scoped to **shadcn/ui** components
- **React Three Fiber**, **drei** and **three.js** for the 3D warehouse, loaded only when that page opens
- **Express 5** read-only API, run alongside the web app with npm workspaces

## Getting started

Requires **Node.js 20+**.

```bash
git clone https://github.com/amndazhar/supplytrace-react.git
cd supplytrace-react
npm install
npm run dev
```

Open **http://localhost:5173**. The API runs on **:4000**, and the dev server proxies `/api` to it.

Other scripts: `npm run dev:frontend`, `npm run dev:backend`, `npm run build`, `npm start` (API only).

## Project structure

```
supplytrace-react/
├── frontend/              React + Vite app (port 5173)
│   └── src/
│       ├── components/        Sidebar, Topbar, shared UI pieces
│       │   └── ui/            shadcn/ui components (table, table-3)
│       ├── lib/               metrics, warehouse and order-journey helpers
│       ├── state/             navigation state (tabs, detail pages, Back history, refresh restore)
│       ├── workspaces/        one file per sidebar page
│       ├── vendor/            the adapted 3D warehouse scene
│       ├── styles.css         CSS copied from the prototype
│       └── tailwind.css       Tailwind, scoped to components/ui
├── backend/               Express API (port 4000)
│   └── src/routes/            /api/health, /api/<collection>
└── shared/
    └── data.js            seed data, used by both frontend and backend
```

## 3D order journey

The Warehouse page opens in a **3D view**. It also has a **Table** view of orders and storage locations for anyone who'd rather skip the illustration. Pick a purchase order, and its package travels to the stage its records say it has reached:

Receiving → Storage → Inspection → Reconciliation → Issue picking → Dispatch

The stage rules live in `frontend/src/lib/orderJourney.js`. From a PO detail page, **View in 3D warehouse** jumps straight to that order.

The scene is adapted from [warehouse-journey-3d](https://github.com/hiobuy/warehouse-journey-3d) by HioBuy (MIT). Its license and a list of the changes from upstream are in `frontend/src/vendor/warehouse-journey-3d/`.

## Styling and components

The prototype's look comes from `styles.css` and is left as it was. New components follow the **shadcn/ui** layout: `components.json`, `src/components/ui/`, and `cn()` in `src/lib/utils.ts`. Tailwind is set up so it can't change the rest of the app:

- **No global reset (preflight)**, so the prototype renders exactly as before.
- **Utilities are generated only from `src/components/ui`.** To use Tailwind classes in another folder, add an `@source` line for it in `tailwind.css`.
- **Colour tokens** (`bg-card`, `text-muted-foreground`, …) use the prototype's palette.

`@/components/ui/*` and `@/lib/utils` point at `src/`. Every other `@/…` import points at the vendored 3D scene. To add a shadcn component, run `npx shadcn@latest add <name>` from `frontend/`. Check what it writes, because the CLI may try to edit `tailwind.css`.

## API

`GET /api` lists every endpoint, for example `/api/suppliers`, `/api/purchase-orders` and `/api/pipeline-overview`. For now the frontend still reads `shared/data.js` directly, as the prototype did. Switching it to fetch from the API is the next step.

<sub>Created by [amndazhar](https://github.com/amndazhar) · 3D scene adapted from [warehouse-journey-3d](https://github.com/hiobuy/warehouse-journey-3d) (MIT)</sub>
