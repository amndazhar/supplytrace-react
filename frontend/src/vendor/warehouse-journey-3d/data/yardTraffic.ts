import type { Vec3 } from "./warehouse";

type Point = readonly [number, number];
type RouteSegment =
  | { kind: "line"; from: Point; to: Point; length: number }
  | { kind: "arc"; center: Point; radius: number; start: number; end: number; length: number };
function line(from: Point, to: Point): RouteSegment {
  return { kind: "line", from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]) };
}
function arc(center: Point, radius: number, start: number, end: number): RouteSegment {
  return { kind: "arc", center, radius, start, end, length: Math.abs(end - start) * radius };
}
function routeLength(route: RouteSegment[]) {
  return route.reduce((total, segment) => total + segment.length, 0);
}
function sampleRoute(route: RouteSegment[], progress: number): { position: Vec3; rotation: number } {
  let remaining = Math.max(0, Math.min(1, progress)) * routeLength(route);
  for (let index = 0; index < route.length; index++) {
    const segment = route[index];
    if (remaining > segment.length && index < route.length - 1) { remaining -= segment.length; continue; }
    const fraction = Math.max(0, Math.min(1, remaining / segment.length));
    if (segment.kind === "line") {
      const dx = segment.to[0] - segment.from[0], dz = segment.to[1] - segment.from[1];
      return { position: [segment.from[0] + dx * fraction, 0, segment.from[1] + dz * fraction], rotation: Math.atan2(dx, dz) };
    }
    const angle = segment.start + (segment.end - segment.start) * fraction;
    const direction = Math.sign(segment.end - segment.start);
    return { position: [segment.center[0] + Math.cos(angle) * segment.radius, 0, segment.center[1] + Math.sin(angle) * segment.radius],
      rotation: Math.atan2(-Math.sin(angle) * direction, Math.cos(angle) * direction) };
  }
  return { position: [0, 0, 0], rotation: 0 };
}
function cycleTime(elapsed: number, phase: number) {
  return ((elapsed + phase * YARD_TRAFFIC_CYCLE) % YARD_TRAFFIC_CYCLE + YARD_TRAFFIC_CYCLE) % YARD_TRAFFIC_CYCLE;
}
function smooth(value: number) {
  const progress = Math.max(0, Math.min(1, value));
  return progress * progress * (3 - 2 * progress);
}
const inbound: RouteSegment[] = [
  line([-66, 43], [-11, 43]),
  arc([-11, 36], 7, Math.PI / 2, 0),
  line([-4, 36], [-4, 23]),
  arc([3, 23], 7, Math.PI, Math.PI * 1.5),
  line([3, 16], [14, 16]),
  arc([14, 22], 6, -Math.PI / 2, 0),
];
const outbound: RouteSegment[] = [
  line([20, 11.8], [20, 15.8]),
  arc([14, 15.8], 6, 0, Math.PI / 2),
  line([14, 21.8], [10, 21.8]),
  arc([10, 27.8], 6, -Math.PI / 2, -Math.PI),
  line([4, 27.8], [4, 36]),
  arc([11, 36], 7, Math.PI, Math.PI / 2),
  line([11, 43], [66, 43]),
];
export const YARD_TRAFFIC_CYCLE = 180;
export const BAY_POSITION: Vec3 = [20, 0, 11.8];
export interface TruckRoutePose { position: Vec3; rotation: number; visible: boolean }
export interface BayTruckPose extends TruckRoutePose {
  parked: boolean;
  loadingTime: number | null;
  hasLoad: boolean;
}
/** Two trucks use phase 0 and .5, taking turns at Bay 5. */
export function sampleBayTruck(elapsed: number, phase = 0): BayTruckPose {
  const time = cycleTime(elapsed, phase);
  if (time < 52) return { position: [...BAY_POSITION], rotation: 0, visible: true, parked: true, loadingTime: time, hasLoad: time >= 18 };
  if (time < 80) {
    const pose = sampleRoute(outbound, (time - 52) / 28);
    return { ...pose, visible: Math.abs(pose.position[0]) < 64, parked: false, loadingTime: null, hasLoad: true };
  }
  if (time < 134) return { position: [66, 0, 43], rotation: Math.PI / 2, visible: false, parked: false, loadingTime: null, hasLoad: false };
  if (time < 170) {
    const pose = sampleRoute(inbound, (time - 134) / 36);
    return { ...pose, visible: Math.abs(pose.position[0]) < 64, parked: false, loadingTime: null, hasLoad: false };
  }
  if (time < 172) return { position: [20, 0, 22], rotation: 0, visible: true, parked: false, loadingTime: null, hasLoad: false };
  // Face away from the warehouse, then reverse slowly toward the doorway.
  return { position: [20, 0, 22 - 10.2 * smooth((time - 172) / 8)], rotation: 0, visible: true, parked: false, loadingTime: null, hasLoad: false };
}
export function sampleBayOperation(elapsed: number): { truckId: string | null; loadingTime: number | null } {
  const first = sampleBayTruck(elapsed, 0);
  if (first.parked) return { truckId: "TRK-2127", loadingTime: first.loadingTime };
  const second = sampleBayTruck(elapsed, .5);
  if (second.parked) return { truckId: "TRK-2658", loadingTime: second.loadingTime };
  return { truckId: null, loadingTime: null };
}
// A road vehicle passes before the next dock truck arrives. It never enters
// the yard; resets happen beyond the modelled campus while it is hidden.
export const YARD_TRUCK_ROUTE_LENGTH = 132;
export const YARD_TRUCK_SPEED = YARD_TRUCK_ROUTE_LENGTH / 42;
export function sampleTruckRoute(elapsed: number, phase = 0): TruckRoutePose {
  const time = cycleTime(elapsed, phase);
  if (time >= 42) return { position: [66, 0, 43], rotation: Math.PI / 2, visible: false };
  const x = -66 + YARD_TRUCK_SPEED * time;
  return { position: [x, 0, 43], rotation: Math.PI / 2, visible: Math.abs(x) < 64 };
}
