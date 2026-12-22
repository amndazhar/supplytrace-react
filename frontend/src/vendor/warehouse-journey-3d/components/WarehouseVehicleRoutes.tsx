import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group } from "three";
import { sampleCourierRoute } from "@/data/courierTraffic";
import { forkliftStartZ, sampleLoadingCycle } from "@/data/yardOperations";
import { sampleBayOperation, sampleBayTruck, sampleTruckRoute } from "@/data/yardTraffic";
import type { Vec3 } from "@/data/warehouse";

const surfaceY = 0.085;
const maxPoints = 64;
const maxArrowVertices = 72;
const ignoreRaycast = () => {};
const nearColor = new Color("#397ff3");
const farColor = new Color("#a3c7fa");
const scratchColor = new Color();
const movingVehicleIds = ["TRK-2127", "TRK-2658", "TRK-3118", "TRI-0105", "FL-03"];
type RoutePose = { position: Vec3; rotation: number; visible: boolean; parked?: boolean };

function vehiclePose(id: string, time: number): RoutePose | null {
  if (id === "TRK-2127" || id === "TRK-2658") return sampleBayTruck(time, id === "TRK-2127" ? 0 : 0.5);
  if (id === "TRK-3118") return sampleTruckRoute(time);
  if (id === "TRI-0105") return sampleCourierRoute(time);
  if (id === "FL-03") {
    const operation = sampleBayOperation(time);
    const state = operation.loadingTime === null
      ? { x: 20, z: forkliftStartZ, rotation: Math.PI }
      : sampleLoadingCycle(operation.loadingTime);
    return { position: [state.x, 0, state.z], rotation: state.rotation, visible: true };
  }
  return null;
}

function makeBuffers() {
  const positions = new Float32Array(maxPoints * 6);
  const colors = new Float32Array(maxPoints * 6);
  const indices = new Uint16Array((maxPoints - 1) * 6);
  for (let index = 0; index < maxPoints - 1; index++) {
    const row = index * 2, offset = index * 6;
    indices.set([row, row + 2, row + 1, row + 1, row + 2, row + 3], offset);
  }
  const ribbon = new BufferGeometry();
  ribbon.setAttribute("position", new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage));
  ribbon.setAttribute("color", new BufferAttribute(colors, 3).setUsage(DynamicDrawUsage));
  ribbon.setIndex(new BufferAttribute(indices, 1));
  ribbon.setDrawRange(0, 0);
  const arrowPositions = new Float32Array(maxArrowVertices * 3);
  const arrows = new BufferGeometry();
  arrows.setAttribute("position", new BufferAttribute(arrowPositions, 3).setUsage(DynamicDrawUsage));
  arrows.setDrawRange(0, 0);
  return { ribbon, arrows, positions, colors, arrowPositions, points: new Float32Array(maxPoints * 2) };
}

function arrowVertex(array: Float32Array, offset: number, x: number, z: number, dx: number, dz: number, forward: number, side: number) {
  array[offset] = x + dx * forward - dz * side;
  array[offset + 1] = surfaceY + 0.004;
  array[offset + 2] = z + dz * forward + dx * side;
  return offset + 3;
}

function writeArrow(array: Float32Array, offset: number, x: number, z: number, dx: number, dz: number) {
  for (let sign = -1; sign <= 1; sign += 2) {
    offset = arrowVertex(array, offset, x, z, dx, dz, -0.2, sign * 0.17);
    offset = arrowVertex(array, offset, x, z, dx, dz, 0.18, 0);
    offset = arrowVertex(array, offset, x, z, dx, dz, -0.2, sign * 0.08);
    offset = arrowVertex(array, offset, x, z, dx, dz, -0.2, sign * 0.08);
    offset = arrowVertex(array, offset, x, z, dx, dz, 0.18, 0);
    offset = arrowVertex(array, offset, x, z, dx, dz, 0.07, 0);
  }
  return offset;
}

function VehicleRoute({ id, elapsed, active }: {
  id: string;
  elapsed: MutableRefObject<number>;
  active: boolean;
}) {
  const group = useRef<Group>(null);
  const buffers = useMemo(makeBuffers, []);
  useEffect(() => () => { buffers.ribbon.dispose(); buffers.arrows.dispose(); }, [buffers]);
  useFrame(() => {
    if (!group.current) return;
    group.current.visible = false;
    if (!active) return;
    const time = elapsed.current;
    const pose = vehiclePose(id, time);
    const before = vehiclePose(id, time - 0.12);
    const after = vehiclePose(id, time + 0.12);
    if (!pose?.visible || pose.parked || !before?.visible || !after?.visible) return;
    const vx = after.position[0] - before.position[0], vz = after.position[2] - before.position[2];
    const speed = Math.hypot(vx, vz) / 0.24;
    if (speed < 0.025 || speed > 10) return;
    const forklift = id === "FL-03";
    const offset = (forklift ? 2.8 : id === "TRI-0105" ? 2.9 : 6.2) + 0.3;
    const direction = Math.sin(pose.rotation) * vx + Math.cos(pose.rotation) * vz >= 0 ? 1 : -1;
    const velocityLength = Math.hypot(vx, vz);
    buffers.points[0] = pose.position[0] + (forklift ? vx / velocityLength : Math.sin(pose.rotation) * direction) * offset;
    buffers.points[1] = pose.position[2] + (forklift ? vz / velocityLength : Math.cos(pose.rotation) * direction) * offset;
    let count = 1;
    let distance = 0;
    let previous = pose;
    // A short moving direction indicator ends at the next stop. It has no
    // complete planned route, no travelled trail and no hidden reset segments.
    // The eight-second horizon accommodates slow yard movements; the painted
    // length is independently capped at nine metres.
    for (let step = 1; step <= 50 && count < maxPoints; step++) {
      const next = vehiclePose(id, time + step * 0.16)!;
      if (!next.visible || next.parked) break;
      const dx = next.position[0] - previous.position[0], dz = next.position[2] - previous.position[2];
      const motionLength = Math.hypot(dx, dz);
      const turn = Math.atan2(Math.sin(next.rotation - previous.rotation), Math.cos(next.rotation - previous.rotation));
      if (motionLength < 0.002 || motionLength > 2 || Math.abs(turn) > 0.5 || (forklift && dx * vx + dz * vz < 0)) break;
      const nextDirection = Math.sin(next.rotation) * dx + Math.cos(next.rotation) * dz >= 0 ? 1 : -1;
      if (!forklift && nextDirection !== direction) break;
      let x = next.position[0] + (forklift ? dx / motionLength : Math.sin(next.rotation) * direction) * offset;
      let z = next.position[2] + (forklift ? dz / motionLength : Math.cos(next.rotation) * direction) * offset;
      const lastX = buffers.points[(count - 1) * 2], lastZ = buffers.points[(count - 1) * 2 + 1];
      const length = Math.hypot(x - lastX, z - lastZ);
      if (distance + length > 9) {
        const fraction = (9 - distance) / length;
        x = lastX + (x - lastX) * fraction;
        z = lastZ + (z - lastZ) * fraction;
      }
      buffers.points[count * 2] = x;
      buffers.points[count * 2 + 1] = z;
      count++;
      distance += Math.min(length, 9 - distance);
      if (distance >= 8.999) break;
      previous = next;
    }
    if (count < 2 || distance < 0.6) return;
    const width = forklift ? 0.4 : id === "TRI-0105" ? 0.43 : 0.58;
    for (let index = 0; index < count; index++) {
      const prior = Math.max(0, index - 1) * 2, following = Math.min(count - 1, index + 1) * 2;
      const dx = buffers.points[following] - buffers.points[prior], dz = buffers.points[following + 1] - buffers.points[prior + 1];
      const length = Math.hypot(dx, dz) || 1;
      const nx = -dz / length * width / 2, nz = dx / length * width / 2;
      const x = buffers.points[index * 2], z = buffers.points[index * 2 + 1], row = index * 6;
      buffers.positions[row] = x + nx; buffers.positions[row + 1] = surfaceY; buffers.positions[row + 2] = z + nz;
      buffers.positions[row + 3] = x - nx; buffers.positions[row + 4] = surfaceY; buffers.positions[row + 5] = z - nz;
      scratchColor.copy(nearColor).lerp(farColor, index / (count - 1));
      for (let side = 0; side < 2; side++) {
        const color = row + side * 3;
        buffers.colors[color] = scratchColor.r; buffers.colors[color + 1] = scratchColor.g; buffers.colors[color + 2] = scratchColor.b;
      }
    }
    let arrowOffset = 0, travelled = 0, nextArrow = 1.3;
    for (let index = 1; index < count; index++) {
      const x = buffers.points[(index - 1) * 2], z = buffers.points[(index - 1) * 2 + 1];
      const dx = buffers.points[index * 2] - x, dz = buffers.points[index * 2 + 1] - z;
      const length = Math.hypot(dx, dz);
      while (nextArrow <= travelled + length && arrowOffset + 36 <= buffers.arrowPositions.length) {
        const fraction = (nextArrow - travelled) / length;
        arrowOffset = writeArrow(buffers.arrowPositions, arrowOffset, x + dx * fraction, z + dz * fraction, dx / length, dz / length);
        nextArrow += 3;
      }
      travelled += length;
    }
    buffers.ribbon.setDrawRange(0, (count - 1) * 6);
    buffers.ribbon.getAttribute("position").needsUpdate = true;
    buffers.ribbon.getAttribute("color").needsUpdate = true;
    buffers.arrows.setDrawRange(0, arrowOffset / 3);
    buffers.arrows.getAttribute("position").needsUpdate = true;
    group.current.visible = true;
  });
  return <group ref={group} visible={false} dispose={null}>
    <mesh geometry={buffers.ribbon} raycast={ignoreRaycast} frustumCulled={false} renderOrder={4}>
      <meshBasicMaterial vertexColors transparent opacity={0.73} depthWrite={false} toneMapped={false} side={DoubleSide} />
    </mesh>
    <mesh geometry={buffers.arrows} raycast={ignoreRaycast} frustumCulled={false} renderOrder={5}>
      <meshBasicMaterial color="#f7fbff" transparent opacity={0.95} depthWrite={false} toneMapped={false} side={DoubleSide} />
    </mesh>
  </group>;
}

export default function WarehouseVehicleRoutes({ elapsed, active }: {
  elapsed: MutableRefObject<number>;
  active: boolean;
}) {
  return <group>
    {movingVehicleIds.map((id) => <VehicleRoute key={id} id={id} elapsed={elapsed} active={active} />)}
  </group>;
}
