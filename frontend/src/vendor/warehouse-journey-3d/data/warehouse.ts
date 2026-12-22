import { DOCK_X } from "./layout";

export type ObjectType = "warehouse" | "dock" | "truck" | "tricycle" | "forklift" | "pallet" | "package";
export type Vec3 = [number, number, number];
export type ViewMode = "exterior" | "interior";

export interface FulfillmentZone {
  id: string;
  name: string;
  number: string;
  position: Vec3;
  size: [number, number];
  color: string;
  description: string;
}

export interface WarehouseObject {
  id: string;
  type: ObjectType;
  position: Vec3;
  rotation: number;
  status: string;
  label: string;
  metadata: Record<string, string | number>;
}

export const warehouse: WarehouseObject = {
  id: "WH-01",
  type: "warehouse",
  position: [0, 0, -17],
  rotation: 0,
  status: "Operational",
  label: "Warehouse 1",
  metadata: {},
};

export const docks: WarehouseObject[] = DOCK_X.map((x, index) => {
  const bay = index + 1;
  const receiving = bay === 1;
  const loading = bay === 5;
  const international = bay >= 6;
  return {
    id: `BAY-0${bay}`,
    type: "dock",
    position: [x, 0, -3.7],
    rotation: 0,
    status: receiving ? "Unloading" : loading ? "Loading" : "Standby",
    label: receiving ? "Bay 1 · Courier receiving" : loading ? "Bay 5 · Outbound loading"
      : international ? `Bay ${bay} · International lanes` : `Bay ${bay} · Standby`,
    metadata: {
      bay: `Bay ${bay}`,
      activity: receiving ? "Courier parcel unloading" : loading ? "Pallet loading" : international ? "Sorter lane staging" : "Standby",
      assignedTruck: loading ? "TRK-2127 / TRK-2658" : receiving ? "TRI-0104 / TRI-0105" : "—",
    },
  };
});

export const trucks: WarehouseObject[] = [
  {
    id: "TRK-2127", type: "truck", position: [20, 0, 11.8], rotation: 0,
    status: "Loading", label: "Truck TRK-2127",
    metadata: { dock: "Bay 5", destination: "Production Line 2", packages: 37, progress: "Alternating rear loading and dispatch" },
  },
  {
    id: "TRI-0104", type: "tricycle", position: [-20, 0, 7.6], rotation: 0,
    status: "Unloading", label: "Courier tricycle TRI-0104",
    metadata: { dock: "Bay 1", task: "Unload local courier parcels", packages: 18 },
  },
  {
    id: "TRI-0105", type: "tricycle", position: [-66, 0, 37], rotation: Math.PI / 2,
    status: "Arriving", label: "Courier tricycle TRI-0105",
    metadata: { dock: "Receiving approach", task: "Bring local courier parcels into the warehouse", packages: 24 },
  },
  {
    id: "TRK-2658", type: "truck", position: [20, 0, 11.8], rotation: 0,
    status: "Arriving", label: "Truck TRK-2658",
    metadata: { dock: "Bay 5", destination: "Warehouse Team B", packages: 64, activity: "Arrive, reverse into Bay 5, load and dispatch" },
  },
  {
    id: "TRK-3118", type: "truck", position: [-66, 0, 43], rotation: Math.PI / 2,
    status: "In transit", label: "Truck TRK-3118",
    metadata: { dock: "Campus road", destination: "Regional depot", packages: 27, activity: "Passing along the external road" },
  },
];

export const forklifts: WarehouseObject[] = [
  {
    id: "FL-03", type: "forklift", position: [20, 0, -2.1], rotation: Math.PI,
    status: "Working", label: "Forklift FL-03",
    metadata: { task: "Lift and load a pallet through the truck's rear doors", battery: "79%", zone: "Bay 5" },
  },
  {
    id: "FL-08", type: "forklift", position: [-32, 0, 8.8], rotation: -Math.PI / 2,
    status: "Idle", label: "Forklift FL-08",
    metadata: { task: "Awaiting assignment", battery: "92%", zone: "Receiving" },
  },
];

export const pallets: WarehouseObject[] = [
  ...[[-29, 8.8], [-25, 8.8], [-29, 11.2]].map(([x, z], index) => ({
    id: `PLT-10${index + 1}`, type: "pallet" as const, position: [x, 0, z] as Vec3,
    rotation: 0, status: "Received", label: `Pallet PLT-10${index + 1}`,
    metadata: { zone: "Receiving", units: 24 + index * 8, contents: "Mixed cartons" },
  })),
  ...[[-20, -6.5], [25, 0.5], [25, 4.4]].map(([x, z], index) => ({
    id: `PLT-20${index + 1}`, type: "pallet" as const, position: [x, 0, z] as Vec3,
    rotation: 0, status: "Staged", label: `Pallet PLT-20${index + 1}`,
    metadata: { zone: "Outbound staging", units: 18 + index * 12, contents: "Packed orders" },
  })),
];

export const packages: WarehouseObject[] = [
  {
    id: "PKG-572", type: "package", position: [-23, 0, -10.5], rotation: 0,
    // SupplyTrace: this single scene object stands in for whichever order is being tracked
    // (see data/tracked.ts); its details come from SupplyTrace data, not this metadata.
    status: "Received", label: "Tracked order",
    metadata: {},
  },
];

export const allObjects = [warehouse, ...docks, ...trucks, ...forklifts, ...pallets, ...packages];
export const objectById = Object.fromEntries(allObjects.map((object) => [object.id, object])) as Record<string, WarehouseObject>;

// SupplyTrace: the six stations are relabelled to SupplyTrace's order flow (ids unchanged so the
// station geometry and animations still line up).
export const zones: FulfillmentZone[] = [
  { id: "receiving", name: "Receiving", number: "01", position: [-23, 0, -10.5], size: [9, 8], color: "#c4dbec", description: "Delivery arrives, DO matched to the PO, GRN posted" },
  { id: "storage", name: "Storage", number: "02", position: [-12, 0, -21], size: [17, 12], color: "#d5e5ee", description: "Putaway into its warehouse bin" },
  { id: "qc", name: "Inspection", number: "03", position: [-1.5, 0, -10.5], size: [9, 8], color: "#d7e8e2", description: "Inspection & quarantine — discrepancies held for review" },
  { id: "consolidation", name: "Reconciliation", number: "04", position: [8.5, 0, -21], size: [12, 12], color: "#dce1ef", description: "PO, delivery order and GRN matched line by line" },
  { id: "packing", name: "Issue picking", number: "05", position: [13.5, 0, -10.5], size: [10, 8], color: "#e9e2d8", description: "Stock picked for an internal issue" },
  { id: "outbound", name: "Dispatch", number: "06", position: [24, 0, -10.5], size: [8, 8], color: "#c9dfed", description: "Issued to its department, project or returned" },
];

const journeyStops: Vec3[] = [
  [-24.7, 1.93, -11.5],
  [-11, 2.755, -20],
  [-0.15, 1.93, -11.12],
  [9.45, 1.93, -21.2],
  [12.65, 1.93, -11.28],
  [22.3, 2.63, -8.45],
];

export const journey = zones.map((zone, index) => ({
  id: zone.id,
  label: zone.name,
  position: journeyStops[index],
}));
