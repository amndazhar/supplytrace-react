/* SupplyTrace addition: which order the 3D package represents, and the furthest stage it has
   really reached. Kept in a tiny external store (not React context) because the scene reads it
   inside the React Three Fiber canvas and every animation frame. */
import { useSyncExternalStore } from "react";

export interface TrackedOrder {
  /** Text on the package's floating tag, e.g. "PO-2026-00415". */
  label: string;
  /** Index of the last journey stage this order has actually reached (0–5). The package stops there. */
  stopAt: number;
}

let state: TrackedOrder = { label: "ORDER", stopAt: 5 };
const listeners = new Set<() => void>();

export const trackedStore = {
  get: () => state,
  set(next: Partial<TrackedOrder>) {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

export function useTrackedOrder() {
  return useSyncExternalStore(trackedStore.subscribe, trackedStore.get, trackedStore.get);
}
