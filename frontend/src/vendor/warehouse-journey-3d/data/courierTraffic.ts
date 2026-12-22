import type { Vec3 } from "./warehouse";

type Point = readonly [number, number];
type Segment =
  | { kind: "line"; from: Point; to: Point; length: number; duration: number }
  | { kind: "arc"; center: Point; radius: number; start: number; end: number; length: number; duration: number };

function line(from: Point, to: Point, speed: number): Segment {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return { kind: "line", from, to, length, duration: length / speed };
}

function arc(center: Point, radius: number, start: number, end: number, speed: number): Segment {
  const length = Math.abs(end - start) * radius;
  return { kind: "arc", center, radius, start, end, length, duration: length / speed };
}

// A small courier lane uses the left side of the wide gateway. The delivery
// stops at x=-14, leaving the existing unloading tricycle and workers clear.
const roadSpeed = 3.2;
const yardSpeed = 2.1;
const incoming: Segment[] = [
  line([-66, 37], [-14, 37], roadSpeed),
  arc([-14, 31], 6, Math.PI / 2, 0, yardSpeed),
  line([-8, 31], [-8, 17], yardSpeed),
  arc([-11.5, 17], 3.5, 0, -Math.PI / 2, yardSpeed),
  line([-11.5, 13.5], [-11.8, 13.5], yardSpeed),
  arc([-11.8, 11.3], 2.2, Math.PI / 2, Math.PI, yardSpeed),
  line([-14, 11.3], [-14, 7.6], yardSpeed),
];
const arrivalDuration = incoming.reduce((total, segment) => total + segment.duration, 0);
const outgoing: Segment[] = [
  // A forward U-turn leaves the parcel bay facing the gateway.
  arc([-11, 7.6], 3, Math.PI, Math.PI * 2, yardSpeed),
  line([-8, 7.6], [-8, 31], yardSpeed),
  arc([-2, 31], 6, Math.PI, Math.PI / 2, yardSpeed),
  line([-2, 37], [66, 37], roadSpeed),
];
const arrivalEnd = arrivalDuration;
// Finish the delivery while the next large truck clears the entry lane.
const departureAt = 65;
const exitEnd = departureAt + outgoing.reduce((total, segment) => total + segment.duration, 0);

// Synchronize with the two bay trucks while retaining a quiet gap off campus.
export const COURIER_TRAFFIC_CYCLE = 180;

export interface CourierRoutePose {
  position: Vec3;
  rotation: number;
  visible: boolean;
  parked: boolean;
  openRear: boolean;
}

function sampleSegment(segment: Segment, progress: number): { position: Vec3; rotation: number } {
  let x: number;
  let z: number;
  let dx: number;
  let dz: number;
  if (segment.kind === "line") {
    dx = segment.to[0] - segment.from[0];
    dz = segment.to[1] - segment.from[1];
    x = segment.from[0] + dx * progress;
    z = segment.from[1] + dz * progress;
  } else {
    const angle = segment.start + (segment.end - segment.start) * progress;
    const direction = Math.sign(segment.end - segment.start);
    x = segment.center[0] + Math.cos(angle) * segment.radius;
    z = segment.center[1] + Math.sin(angle) * segment.radius;
    dx = -Math.sin(angle) * direction;
    dz = Math.cos(angle) * direction;
  }
  return { position: [x, 0, z], rotation: Math.atan2(dx, dz) };
}

function samplePath(segments: Segment[], elapsed: number): { position: Vec3; rotation: number } {
  let remaining = Math.max(0, elapsed);
  for (const segment of segments) {
    if (remaining > segment.duration) {
      remaining -= segment.duration;
      continue;
    }
    return sampleSegment(segment, remaining / segment.duration);
  }
  return sampleSegment(segments[segments.length - 1], 1);
}

/** The vehicle faces local +z. All visible movement is forwards: after the
 * delivery it makes a U-turn, drives through the gateway, and joins the road.
 * No position or heading reset is visible on campus. */
export function sampleCourierRoute(elapsedSeconds: number): CourierRoutePose {
  const elapsed = ((elapsedSeconds % COURIER_TRAFFIC_CYCLE) + COURIER_TRAFFIC_CYCLE) % COURIER_TRAFFIC_CYCLE;
  if (elapsed < arrivalEnd) {
    const pose = samplePath(incoming, elapsed);
    return { ...pose, visible: pose.position[0] > -64, parked: false, openRear: false };
  }
  if (elapsed < departureAt) {
    return { position: [-14, 0, 7.6], rotation: Math.PI, visible: true, parked: true, openRear: true };
  }
  if (elapsed < exitEnd) {
    const pose = samplePath(outgoing, elapsed - departureAt);
    return { ...pose, visible: pose.position[0] < 64, parked: false, openRear: false };
  }
  return { position: [66, 0, 37], rotation: Math.PI / 2, visible: false, parked: false, openRear: false };
}
