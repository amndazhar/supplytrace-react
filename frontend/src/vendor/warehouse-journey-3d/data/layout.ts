/** Shared building and campus dimensions. Scene parts, camera bounds and
 * interior layout all derive from these values. */
export const BUILDING = {
  minX: -44,
  maxX: 44,
  backZ: -50,
  frontZ: -4.58,
  height: 11,
  wall: 0.35,
} as const;

export const BUILDING_WIDTH = BUILDING.maxX - BUILDING.minX;
export const BUILDING_DEPTH = BUILDING.frontZ - BUILDING.backZ;
export const BUILDING_CENTER_Z = (BUILDING.frontZ + BUILDING.backZ) / 2;

/** Glass office annex in the front-left corner of the hall. */
export const OFFICE = { minX: -44, maxX: -30, frontZ: -2.7, backZ: -17, height: 12.2 } as const;

export const CAMPUS = {
  fenceX: 70,
  fenceBackZ: -64,
  fenceFrontZ: 30.1,
  gateHalfWidth: 12.5,
} as const;

/** Dock door centres along the front wall. Bays 1 and 5 carry live traffic. */
export const DOCK_X = [-20, -10, 0, 10, 20, 30, 38] as const;

type Point3 = [number, number, number];

export const CAMERA: {
  exterior: { target: Point3; position: Point3 };
  interior: { target: Point3; position: Point3 };
  bounds: Record<"exterior" | "interior", { minX: number; maxX: number; minZ: number; maxZ: number }>;
} = {
  exterior: { target: [8, 0, -16], position: [50, 64, 76] },
  interior: { target: [6, 0, -24], position: [44, 60, 30] },
  bounds: {
    exterior: { minX: -80, maxX: 80, minZ: -62, maxZ: 50 },
    interior: { minX: -42, maxX: 42, minZ: -48, maxZ: -5 },
  },
};
