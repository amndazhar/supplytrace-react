import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import { Color, InstancedMesh, MathUtils, MeshStandardMaterial, Object3D } from "three";
import Text from "./SceneText";
import { GEOMETRY, Instances, PartList } from "./Instanced";
import { usePlaybackClock } from "./PlaybackClock";
import VehicleForklift from "./VehicleForklift";
import { BUILDING, OFFICE } from "@/data/layout";

/** Large-scale hall around the six journey zones: high-bay reserve storage,
 * a sortation conveyor, inbound staging, the operations office and AMRs. */

const F = 0.45;
const NO_RAYCAST = () => null;

// High-bay racking occupies the rear third of the hall.
const RACK_FRONT = -33;
const RACK_BAYS = 5;
const BAY_LENGTH = 3;
const RACK_LEVELS = [F, 2.45, 4.45, 6.45];
const RACK_HEIGHT = 8.5;
export const RACK_ROWS = Array.from({ length: 13 }, (_, index) => -37.2 + index * 6.2);

// Sortation conveyor path (x, z) at belt height.
const BELT_Y = F + 1.08;
const CONVEYOR: [number, number][] = [[-40.5, -29.9], [36.8, -29.9], [36.8, -8.6]];
const COUNTRIES = ["KR", "JP", "US", "DE", "GB", "AU", "SG", "FR", "CA", "NL", "AE", "MY"];

function seeded(index: number) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function FloorDetails() {
  const parts = useMemo(() => {
    const list = new PartList();
    const { minX, maxX, backZ, frontZ } = BUILDING;
    // Saw-cut joints in the polished slab.
    for (let x = minX + 6; x < maxX; x += 6) list.add([x, F + 0.004, (backZ + frontZ) / 2], [0.035, 0.008, frontZ - backZ - 0.4], "#dbe4e8");
    for (let z = backZ + 6; z < frontZ; z += 6) list.add([0, F + 0.004, z], [maxX - minX - 0.4, 0.008, 0.035], "#dbe4e8");
    // Cross aisle safety lines and pedestrian walkway.
    for (const z of [-28.45, -32.05]) list.add([1, F + 0.012, z], [84, 0.012, 0.13], "#e0b85c");
    for (let x = -40; x <= 40; x += 2.6) list.add([x, F + 0.012, -31.25], [1.2, 0.012, 0.12], "#f4f7f6");
    list.add([1, F + 0.008, -27.62], [84, 0.01, 0.9], "#cfe1d8");
    for (let x = -41; x <= 41; x += 1.05) list.add([x, F + 0.014, -27.62], [0.5, 0.01, 0.8], "#e6efe9");
    // Inbound staging lanes.
    for (let z = -19; z >= -27; z -= 2.7) list.add([-36.6, F + 0.012, z], [12.6, 0.012, 0.1], "#e0b85c");
    // Sorter lane bays.
    list.add([41, F + 0.012, -17.5], [0.1, 0.012, 19], "#e0b85c");
    list.add([32.6, F + 0.012, -17.5], [0.1, 0.012, 19], "#e0b85c");
    return list.items;
  }, []);
  return <Instances parts={parts} castShadow={false} />;
}

function Columns() {
  const parts = useMemo(() => {
    const list = new PartList();
    for (const x of [-33, -22, -11, 0, 11, 22, 33]) {
      list.add([x, BUILDING.height / 2, -28.45 - 0.01], [0.5, BUILDING.height, 0.5], "#b6c7d2");
      list.add([x, F + 0.5, -28.46], [0.86, 1, 0.86], "#e3b84e");
      list.add([x, F + 0.32, -28.46], [0.9, 0.18, 0.9], "#3d4a54");
      list.add([x, F + 0.72, -28.46], [0.9, 0.18, 0.9], "#3d4a54");
      list.add([x, BUILDING.height - 0.9, -28.46], [0.7, 0.5, 0.7], "#a9bcc8");
    }
    // Primary roof girder: ties the column line to the side walls.
    list.add([0, BUILDING.height - 0.3, -28.46], [BUILDING.maxX - BUILDING.minX, 0.36, 0.26], "#c4d2db");
    list.add([0, BUILDING.height - 0.08, -28.46], [BUILDING.maxX - BUILDING.minX, 0.07, 0.5], "#b9c9d3");
    return list.items;
  }, []);
  return <Instances parts={parts} />;
}

function HighBayRacks() {
  const groups = useMemo(() => {
    const frames = new PartList();
    const beams = new PartList();
    const wood = new PartList();
    const cartons = new PartList();
    const wrapped = new PartList();
    const totes = new PartList();
    const guards = new PartList();
    const length = RACK_BAYS * BAY_LENGTH;
    const centerZ = RACK_FRONT - length / 2;
    let index = 0;
    for (const cx of RACK_ROWS) {
      for (const face of [-1, 1]) {
        const x = cx + face * 0.72;
        for (let bay = 0; bay <= RACK_BAYS; bay++) {
          const z = RACK_FRONT - bay * BAY_LENGTH;
          for (const depth of [-0.56, 0.56]) frames.add([x + depth, F + RACK_HEIGHT / 2, z], [0.12, RACK_HEIGHT, 0.12], "#2f6db5");
          for (const y of [1.6, 4.2, 6.8]) frames.add([x, F + y, z], [1.12, 0.06, 0.06], "#5b8fcb");
        }
        for (const level of RACK_LEVELS.slice(1)) {
          for (const depth of [-0.56, 0.56]) beams.add([x + depth, level - 0.08, centerZ], [0.1, 0.16, length], "#e3934a");
        }
        for (const [levelIndex, level] of RACK_LEVELS.entries()) {
          for (let slot = 0; slot < RACK_BAYS * 2; slot++) {
            index++;
            const random = seeded(index);
            if (random < 0.13) continue;
            const z = RACK_FRONT - 0.75 - slot * 1.5;
            const base = levelIndex === 0 ? F : level;
            wood.add([x, base + 0.07, z], [1.08, 0.14, 1.18], "#b18758");
            const loadHeight = 1.05 + seeded(index + 7) * 0.6;
            const loadY = base + 0.14 + loadHeight / 2;
            if (random < 0.55) cartons.add([x, loadY, z], [1.02, loadHeight, 1.12], random < 0.34 ? "#c29a6b" : "#b88d5f");
            else if (random < 0.86) wrapped.add([x, loadY, z], [1.04, loadHeight, 1.14], random < 0.7 ? "#dce8ef" : "#cfdfea");
            else totes.add([x, loadY - loadHeight * 0.18, z], [0.98, loadHeight * 0.64, 1.1], "#4b86bf");
          }
        }
      }
      guards.add([cx, F + 0.3, RACK_FRONT + 0.25], [2.7, 0.6, 0.22], "#e3b84e");
      guards.add([cx, F + 0.3, RACK_FRONT - length - 0.25], [2.7, 0.6, 0.22], "#e3b84e");
      // Aisle sign above the rack end.
      frames.add([cx, F + RACK_HEIGHT + 0.45, RACK_FRONT + 0.05], [2.2, 0.75, 0.08], "#ffffff");
    }
    return {
      frames: frames.items, beams: beams.items, wood: wood.items, cartons: cartons.items,
      wrapped: wrapped.items, totes: totes.items, guards: guards.items,
    };
  }, []);
  return <group>
    <Instances parts={groups.frames} roughness={0.55} metalness={0.3} />
    <Instances parts={groups.beams} roughness={0.5} metalness={0.25} />
    <Instances parts={groups.wood} roughness={0.9} />
    <Instances parts={groups.cartons} shape="soft" />
    <Instances parts={groups.wrapped} shape="soft" roughness={0.35} metalness={0.05} />
    <Instances parts={groups.totes} shape="soft" roughness={0.55} />
    <Instances parts={groups.guards} />
    {RACK_ROWS.map((cx, index) => <Text key={cx} position={[cx, F + RACK_HEIGHT + 0.45, RACK_FRONT + 0.1]} fontSize={0.42} color="#2c5f92" fontWeight={800}
      anchorX="center" anchorY="middle" raycast={NO_RAYCAST}>{`A-${String(index + 1).padStart(2, "0")}`}</Text>)}
  </group>;
}

function conveyorLength() {
  let total = 0;
  for (let index = 1; index < CONVEYOR.length; index++) {
    const [ax, az] = CONVEYOR[index - 1];
    const [bx, bz] = CONVEYOR[index];
    total += Math.hypot(bx - ax, bz - az);
  }
  return total;
}
const CONVEYOR_LENGTH = conveyorLength();

function sampleConveyor(distance: number): [number, number, number] {
  let remaining = ((distance % CONVEYOR_LENGTH) + CONVEYOR_LENGTH) % CONVEYOR_LENGTH;
  for (let index = 1; index < CONVEYOR.length; index++) {
    const [ax, az] = CONVEYOR[index - 1];
    const [bx, bz] = CONVEYOR[index];
    const length = Math.hypot(bx - ax, bz - az);
    if (remaining <= length) {
      const t = remaining / length;
      return [ax + (bx - ax) * t, az + (bz - az) * t, Math.atan2(bx - ax, bz - az)];
    }
    remaining -= length;
  }
  const [x, z] = CONVEYOR[CONVEYOR.length - 1];
  return [x, z, 0];
}

function Conveyor() {
  const parts = useMemo(() => {
    const list = new PartList();
    for (let index = 1; index < CONVEYOR.length; index++) {
      const [ax, az] = CONVEYOR[index - 1];
      const [bx, bz] = CONVEYOR[index];
      const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
      const length = Math.hypot(bx - ax, bz - az) + 1.1;
      const cx = (ax + bx) / 2;
      const cz = (az + bz) / 2;
      const size = (w: number, h: number): [number, number, number] => alongX ? [length, h, w] : [w, h, length];
      list.add([cx, BELT_Y - 0.12, cz], size(1.15, 0.2), "#8fa5b3");
      list.add([cx, BELT_Y - 0.005, cz], size(0.95, 0.03), "#4f6474");
      for (const side of [-0.6, 0.6]) {
        list.add(alongX ? [cx, BELT_Y + 0.08, cz + side] : [cx + side, BELT_Y + 0.08, cz], size(0.07, 0.2), "#dfe8ec");
      }
      const steps = Math.floor(length / 2.4);
      for (let step = 0; step <= steps; step++) {
        const t = step / steps;
        const x = MathUtils.lerp(ax, bx, t);
        const z = MathUtils.lerp(az, bz, t);
        for (const side of [-0.45, 0.45]) list.add(alongX ? [x, (F + BELT_Y) / 2 - 0.1, z + side] : [x + side, (F + BELT_Y) / 2 - 0.1, z], [0.09, BELT_Y - F - 0.2, 0.09], "#6c8494");
      }
    }
    // Sorter chutes and roll cages either side of the final run.
    const [sx] = CONVEYOR[CONVEYOR.length - 1];
    for (let lane = 0; lane < 6; lane++) {
      const z = -26 + lane * 3.1;
      for (const side of [-1, 1]) {
        list.add([sx + side * 1.25, BELT_Y - 0.28, z], [1.4, 0.06, 1.2], "#b5c7d3", [0, 0, side * 0.34]);
        const cageX = sx + side * 2.95;
        list.add([cageX, F + 0.95, z], [1.25, 1.7, 1.3], "#9cb3c2");
        list.add([cageX, F + 0.12, z], [1.3, 0.12, 1.35], "#6b8291");
        list.add([cageX, F + 0.75, z], [1.05, 1.15 - (lane % 3) * 0.24, 1.1], lane % 2 ? "#c29a6b" : "#d1ad83");
      }
    }
    return list.items;
  }, []);
  const [sx] = CONVEYOR[CONVEYOR.length - 1];
  return <group>
    <Instances parts={parts} roughness={0.6} metalness={0.2} />
    {Array.from({ length: 12 }, (_, index) => {
      const lane = Math.floor(index / 2);
      const side = index % 2 ? 1 : -1;
      return <Text key={index} position={[sx + side * 2.95, F + 2.05, -26 + lane * 3.1]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.42}
        color="#2c5f92" fontWeight={800} anchorX="center" anchorY="middle" raycast={NO_RAYCAST}>{COUNTRIES[index]}</Text>;
    })}
    <MovingParcels />
  </group>;
}

const parcelMaterial = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.75, metalness: 0.02 });
const scratch = new Object3D();
const tint = new Color();

function MovingParcels() {
  const mesh = useRef<InstancedMesh>(null);
  const clock = usePlaybackClock();
  const count = 26;
  const spacing = CONVEYOR_LENGTH / count;
  useLayoutEffect(() => {
    if (!mesh.current) return;
    for (let index = 0; index < count; index++) {
      mesh.current.setColorAt(index, tint.set(index % 3 === 0 ? "#4b86bf" : index % 3 === 1 ? "#c29a6b" : "#d6b88f"));
    }
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, []);
  useFrame(() => {
    if (!mesh.current) return;
    const travel = clock.current.elapsed * 1.25;
    for (let index = 0; index < count; index++) {
      const [x, z, heading] = sampleConveyor(travel + index * spacing);
      const tote = index % 3 === 0;
      scratch.position.set(x, BELT_Y + (tote ? 0.21 : 0.24), z);
      scratch.rotation.set(0, heading, 0);
      scratch.scale.set(tote ? 0.62 : 0.66 + (index % 4) * 0.05, tote ? 0.38 : 0.42 + (index % 2) * 0.1, tote ? 0.82 : 0.58);
      scratch.updateMatrix();
      mesh.current.setMatrixAt(index, scratch.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[GEOMETRY.soft, parcelMaterial, count]} castShadow receiveShadow frustumCulled={false} raycast={NO_RAYCAST} />;
}

function InboundStaging() {
  const parts = useMemo(() => {
    const list = new PartList();
    let index = 0;
    for (let lane = 0; lane < 3; lane++) {
      const z = -20.35 - lane * 2.7;
      for (let slot = 0; slot < 5; slot++) {
        index++;
        if (seeded(index + 40) < 0.2) continue;
        const x = -41.8 + slot * 2.3;
        const height = 0.9 + seeded(index + 3) * 0.8;
        list.add([x, F + 0.07, z], [1.9, 0.14, 1.9], "#b18758");
        list.add([x, F + 0.14 + height / 2, z], [1.8, height, 1.8], seeded(index) < 0.6 ? "#c29a6b" : "#dce8ef");
      }
    }
    return list.items;
  }, []);
  return <group>
    <Instances parts={parts} shape="soft" />
    <group position={[-31.5, F, -24.5]} rotation={[0, -Math.PI / 2, 0]}><VehicleForklift hovered={false} /></group>
  </group>;
}

function OfficeInterior() {
  const { solid, glass, screens } = useMemo(() => {
    const solidList = new PartList();
    const glassList = new PartList();
    const screenList = new PartList();
    const { minX, maxX, frontZ, backZ } = OFFICE;
    const innerFront = frontZ - 0.25;
    // Carpet, partition plinths and glass.
    solidList.add([(minX + maxX) / 2, F + 0.01, (innerFront + backZ) / 2], [maxX - minX - 0.3, 0.02, innerFront - backZ - 0.2], "#d6e0e9");
    solidList.add([maxX + 0.15, F + 0.25, (frontZ + backZ) / 2 - 1.5], [0.16, 0.5, frontZ - backZ - 3], "#c5d3dc");
    solidList.add([(minX + maxX) / 2, F + 0.25, backZ - 0.1], [maxX - minX, 0.5, 0.16], "#c5d3dc");
    glassList.add([maxX + 0.15, F + 1.85, (frontZ + backZ) / 2 - 1.5], [0.06, 2.7, frontZ - backZ - 3], "#a7c8e2");
    glassList.add([(minX + maxX) / 2, F + 1.85, backZ - 0.1], [maxX - minX, 2.7, 0.06], "#a7c8e2");
    for (let z = backZ + 2; z < frontZ - 3; z += 2.4) solidList.add([maxX + 0.15, F + 1.6, z], [0.1, 3.2, 0.1], "#e8eef1");
    for (let x = minX + 2; x < maxX; x += 2.4) solidList.add([x, F + 1.6, backZ - 0.1], [0.1, 3.2, 0.1], "#e8eef1");
    // Desk clusters with monitors and chairs.
    for (const [cx, cz] of [[-40.6, -13.2], [-35, -13.2], [-40.6, -8.4], [-35, -8.4]] as const) {
      solidList.add([cx, F + 0.78, cz], [3.6, 0.08, 2.2], "#f4f6f5");
      solidList.add([cx, F + 0.39, cz], [3.4, 0.74, 0.08], "#9fb2bf");
      for (const dx of [-0.9, 0.9]) for (const dz of [-0.55, 0.55]) {
        screenList.add([cx + dx, F + 1.12, cz + dz * 0.25], [0.7, 0.42, 0.04], "#35506a");
        solidList.add([cx + dx, F + 0.52, cz + dz * 2.05], [0.55, 0.12, 0.55], "#3e5a73");
        solidList.add([cx + dx, F + 0.82, cz + dz * 2.3], [0.55, 0.5, 0.1], "#3e5a73");
      }
    }
    // Meeting table and a large operations display.
    solidList.add([-36.8, F + 0.78, -4.3], [4.6, 0.1, 1.7], "#f4f6f5");
    solidList.add([-36.8, F + 0.4, -4.3], [0.3, 0.76, 0.3], "#9fb2bf");
    screenList.add([-37.5, F + 2.2, backZ + 0.05], [5.2, 2.2, 0.1], "#1f3d5c");
    // Planters.
    for (const [x, z] of [[-31.2, -16.2], [-43.2, -16.2], [-31.2, -3.6]] as const) {
      solidList.add([x, F + 0.35, z], [0.6, 0.7, 0.6], "#e7ecef");
      solidList.add([x, F + 1.05, z], [0.9, 0.9, 0.9], "#82a790");
    }
    return { solid: solidList.items, glass: glassList.items, screens: screenList.items };
  }, []);
  return <group>
    <Instances parts={solid} />
    <Instances parts={glass} roughness={0.12} metalness={0.3} transparent opacity={0.42} castShadow={false} />
    <Instances parts={screens} roughness={0.25} emissive="#2d6bb0" emissiveIntensity={0.35} castShadow={false} />
    <Text position={[-37.5, F + 2.75, OFFICE.backZ + 0.12]} fontSize={0.3} color="#9cc8f2" fontWeight={800} anchorX="center" anchorY="middle" raycast={NO_RAYCAST}>LIVE OPERATIONS</Text>
    <Text position={[-37.5, F + 2.1, OFFICE.backZ + 0.12]} fontSize={0.58} color="#ffffff" fontWeight={800} anchorX="center" anchorY="middle" raycast={NO_RAYCAST}>98.6% ON TIME</Text>
    <Text position={[-37.5, F + 0.08, -10.8]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.48} color="#7d97ad" fontWeight={800} anchorX="center" raycast={NO_RAYCAST}>OPERATIONS CENTRE</Text>
  </group>;
}

const robotMaterial = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, metalness: 0.15 });

/** AMRs shuttle totes between the rack aisles and the cross-aisle conveyor. */
function Robots() {
  const bodies = useRef<InstancedMesh>(null);
  const loads = useRef<InstancedMesh>(null);
  const clock = usePlaybackClock();
  const lanes = useMemo(() => [1, 3, 5, 7, 9, 11].map((row, index) => ({
    x: RACK_ROWS[row] + 3.1, phase: index * 3.7, period: 26 + index * 1.7,
  })), []);
  useLayoutEffect(() => {
    if (!bodies.current || !loads.current) return;
    lanes.forEach((_, index) => {
      bodies.current!.setColorAt(index, tint.set("#f08a3c"));
      loads.current!.setColorAt(index, tint.set(index % 2 ? "#4b86bf" : "#c29a6b"));
    });
    if (bodies.current.instanceColor) bodies.current.instanceColor.needsUpdate = true;
    if (loads.current.instanceColor) loads.current.instanceColor.needsUpdate = true;
  }, [lanes]);
  useFrame(() => {
    if (!bodies.current || !loads.current) return;
    const time = clock.current.elapsed;
    lanes.forEach((lane, index) => {
      const cycle = ((time + lane.phase) % lane.period) / lane.period;
      // Out along the aisle, pause, return carrying a tote, pause at the conveyor.
      const travel = cycle < 0.4 ? MathUtils.smoothstep(cycle, 0.02, 0.4)
        : cycle < 0.5 ? 1 : cycle < 0.9 ? 1 - MathUtils.smoothstep(cycle, 0.5, 0.9) : 0;
      const z = MathUtils.lerp(-31.2, -46.5, travel);
      const heading = cycle < 0.45 ? Math.PI : 0;
      scratch.position.set(lane.x, F + 0.22, z);
      scratch.rotation.set(0, heading, 0);
      scratch.scale.set(0.95, 0.34, 1.25);
      scratch.updateMatrix();
      bodies.current!.setMatrixAt(index, scratch.matrix);
      const carrying = cycle >= 0.45 && cycle < 0.95;
      scratch.position.y = F + 0.62;
      scratch.scale.set(carrying ? 0.7 : 0.001, carrying ? 0.42 : 0.001, carrying ? 0.9 : 0.001);
      scratch.updateMatrix();
      loads.current!.setMatrixAt(index, scratch.matrix);
    });
    bodies.current.instanceMatrix.needsUpdate = true;
    loads.current.instanceMatrix.needsUpdate = true;
  });
  return <group>
    <instancedMesh ref={bodies} args={[GEOMETRY.soft, robotMaterial, lanes.length]} castShadow frustumCulled={false} raycast={NO_RAYCAST} />
    <instancedMesh ref={loads} args={[GEOMETRY.soft, parcelMaterial, lanes.length]} castShadow frustumCulled={false} raycast={NO_RAYCAST} />
  </group>;
}

function SafetyFixtures() {
  const parts = useMemo(() => {
    const list = new PartList();
    for (const x of [-30, -6, 18]) {
      list.add([x, F + 1.4, BUILDING.backZ + 0.18], [0.7, 1, 0.2], "#c9564d");
      list.add([x, F + 3.4, BUILDING.backZ + 0.16], [0.9, 0.34, 0.12], "#3f9b6e");
    }
    for (const z of [-40, -22]) {
      list.add([BUILDING.maxX - 0.18, F + 1.4, z], [0.2, 1, 0.7], "#c9564d");
      list.add([BUILDING.maxX - 0.16, F + 3.4, z], [0.12, 0.34, 0.9], "#3f9b6e");
    }
    return list.items;
  }, []);
  return <Instances parts={parts} castShadow={false} />;
}

export default function WarehouseHall({ active }: { active: boolean }) {
  // The office stays mounted for the glazed exterior; the hall only renders inside.
  return <group>
    <OfficeInterior />
    <group visible={active}>
      <FloorDetails />
      <Columns />
      <HighBayRacks />
      <Conveyor />
      <InboundStaging />
      <Robots />
      <SafetyFixtures />
    </group>
  </group>;
}
