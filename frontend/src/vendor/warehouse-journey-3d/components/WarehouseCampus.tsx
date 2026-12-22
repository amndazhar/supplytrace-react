import { useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import Text from "./SceneText";
import { Instances, PartList } from "./Instanced";
import { BRAND_WORDMARK, brandFontSize } from "@/config/demo";
import { BUILDING, CAMPUS, OFFICE } from "@/data/layout";

const { fenceX, fenceBackZ, fenceFrontZ, gateHalfWidth } = CAMPUS;
const NO_RAYCAST = () => null;

const TREES: [number, number, number][] = [
  // Front lawns either side of the yard.
  [-64, 4, 1.1], [-58, 9, 0.9], [-63, 15, 1], [-56, 21, 1.15], [-64, 25, 0.85], [-50, 26, 0.95],
  [64, 4, 1.05], [58, 10, 0.95], [63, 16, 1.1], [55, 22, 0.9], [64, 25, 1], [49, 26, 1.05],
  // Behind the building.
  ...Array.from({ length: 13 }, (_, index) => [-60 + index * 10, -61 + (index % 2) * 1.6, 0.85 + (index % 3) * 0.13] as [number, number, number]),
  // Road verge.
  [-60, 52, 1], [-46, 52, 0.85], [-30, 52.5, 1.05], [30, 52, 0.95], [46, 52.5, 1.08], [60, 52, 0.9],
  // Parking and trailer yard islands.
  [-58, -5.5, 0.75], [-58, -30, 0.7], [58, -5.5, 0.72],
];

const CAR_COLORS = ["#f3f5f7", "#c8d1d9", "#34506d", "#8fb0cf", "#5b6670", "#e9eef2", "#b98f62", "#dfe5ea"];

function Ground({ onGround }: { onGround: (event: ThreeEvent<MouseEvent>) => void }) {
  const parts = useMemo(() => {
    const list = new PartList();
    // Base plinth and paved operational campus.
    list.add([0, -0.28, -6], [152, 0.5, 132], "#c3d2ea");
    list.add([0, -0.015, -16], [fenceX * 2, 0.06, fenceFrontZ - fenceBackZ], "#d3dff4");
    // Landscaped verges.
    for (const side of [-1, 1]) {
      list.add([side * 58.5, 0.01, 15], [19, 0.07, 26], "#c7dad6");
      list.add([side * 58.5, 0.05, 15], [18.4, 0.04, 25.4], "#cfe1db");
    }
    list.add([0, 0.01, -60.2], [fenceX * 2 - 1, 0.07, 6.6], "#c7dad6");
    // Service road around the building.
    list.add([0, 0.012, -55], [BUILDING.maxX * 2 + 16, 0.04, 6.4], "#bccfef");
    for (let x = -48; x <= 48; x += 6) list.add([x, 0.04, -55], [3, 0.02, 0.12], "#f4f7fe");
    // Parking lot and trailer yard aprons.
    list.add([-58, 0.012, -30], [16, 0.04, 44], "#bccfef");
    list.add([58, 0.012, -30], [16, 0.04, 44], "#bccfef");
    for (let z = -50; z <= -10; z += 2.9) {
      list.add([-62.4, 0.04, z], [5.2, 0.02, 0.09], "#f4f7fe");
      list.add([-53.6, 0.04, z], [5.2, 0.02, 0.09], "#f4f7fe");
    }
    list.add([-58, 0.04, -30], [0.1, 0.02, 41], "#f4f7fe");
    for (let x = 51; x <= 66; x += 4) list.add([x, 0.04, -30], [0.1, 0.02, 40], "#f4f7fe");
    // Public road.
    list.add([0, 0.012, 40], [230, 0.05, 13.5], "#aec7f3");
    list.add([0, 0.04, 31.9], [228, 0.04, 1.45], "#f4f7fe");
    list.add([0, 0.04, 47.6], [228, 0.04, 1.35], "#f4f7fe");
    list.add([0, 0.025, 44], [228, 0.035, 0.11], "#f9faf8");
    for (let x = -102; x <= 102; x += 15) list.add([x, 0.025, 40], [6, 0.035, 0.12], "#f8faf7");
    // Yard markings.
    list.add([0, 0.03, -3.4], [BUILDING.maxX * 2 - 16, 0.04, 1.3], "#aebcc7");
    for (const { x, z, width, depth } of [{ x: -20, z: 7.6, width: 3.7, depth: 6.6 }, { x: -14, z: 7.6, width: 3.7, depth: 6.6 }, { x: 20, z: 11.8, width: 5, depth: 13.5 }, { x: 30, z: 11.8, width: 5, depth: 13.5 }, { x: 38, z: 11.8, width: 5, depth: 13.5 }]) {
      list.add([x, 0.024, z], [width, 0.008, depth], "#c8d9f6");
      for (const side of [-1, 1]) list.add([x + side * width / 2, 0.045, z], [0.09, 0.025, depth], "#e4bf69");
      for (const side of [-1, 1]) list.add([x, 0.045, z + side * depth / 2], [width, 0.025, 0.09], "#e4bf69");
    }
    for (const z of [23, 27, 31]) list.add([0, 0.045, z], [0.075, 0.025, 1.9], "#f8faf7");
    list.add([0, 0.025, fenceFrontZ], [gateHalfWidth * 2 - 0.3, 0.025, 1.1], "#f9faf8");
    // Pedestrian walkway from the gate to the office entrance.
    for (let z = 1.6; z < 29; z += 1.4) list.add([-45.5, 0.04, z], [2.4, 0.02, 0.7], "#e5ecf9");
    return list.items;
  }, []);
  return <group>
    <Instances parts={parts} castShadow={false} />
    <mesh position={[0, -0.34, -6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={onGround}>
      <planeGeometry args={[340, 260]} />
      <meshStandardMaterial color="#e5edf9" />
    </mesh>
  </group>;
}

function Perimeter() {
  const parts = useMemo(() => {
    const list = new PartList();
    const rail = "#a8b7be";
    // Rear and side fence.
    list.add([0, 0.45, fenceBackZ], [fenceX * 2, 0.9, 0.16], rail);
    for (const side of [-1, 1]) list.add([side * fenceX, 0.45, (fenceBackZ + fenceFrontZ) / 2], [0.16, 0.9, fenceFrontZ - fenceBackZ], rail);
    // Front fence either side of the gateway.
    const frontLength = fenceX - gateHalfWidth;
    for (const side of [-1, 1]) list.add([side * (gateHalfWidth + frontLength / 2), 0.48, fenceFrontZ], [frontLength, 0.96, 0.16], rail);
    for (let x = -fenceX; x <= fenceX; x += 12) {
      list.add([x, 0.72, fenceBackZ], [0.3, 1.45, 0.3], "#8296a1");
      if (Math.abs(x) > gateHalfWidth + 1) list.add([x, 0.72, fenceFrontZ], [0.3, 1.45, 0.3], "#8296a1");
    }
    for (let z = fenceBackZ; z <= fenceFrontZ; z += 12) for (const side of [-1, 1]) list.add([side * fenceX, 0.72, z], [0.3, 1.45, 0.3], "#8296a1");
    // Gate piers and the security booth.
    for (const side of [-1, 1]) list.add([side * gateHalfWidth, 0.7, fenceFrontZ], [0.3, 1.4, 0.4], "#3578d5");
    // The booth sits west of the gateway, clear of the truck turning circle.
    list.add([-17, 1.35, 27.4], [3.2, 2.7, 2.4], "#eef3f5");
    list.add([-17, 2.82, 27.4], [3.8, 0.24, 3], "#f8fafb");
    list.add([-17, 1.65, 28.62], [2.6, 1.05, 0.06], "#9bbfdd");
    list.add([-15.38, 1.65, 27.4], [0.06, 1.05, 1.8], "#9bbfdd");
    list.add([-17, 2.98, 27.4], [3.8, 0.08, 3], "#3578d5");
    // Boom barriers in the raised position.
    for (const [x, direction] of [[-11.9, 1], [11.9, -1]] as const) {
      const angle = 1.15;
      list.add([x, 0.55, fenceFrontZ - 0.9], [0.45, 1.1, 0.45], "#e6ecef");
      list.add([x + direction * 2.8 * Math.cos(angle), 1.05 + 2.8 * Math.sin(angle), fenceFrontZ - 0.9], [5.6, 0.12, 0.12], "#ffffff", [0, 0, direction * angle]);
    }
    // Street lights.
    for (const [x, z] of [[-40, 31], [-18, 31], [18, 31], [40, 31], [-50, -8], [-50, -52], [50, -8], [50, -52], [-24, -58], [24, -58]] as const) {
      list.add([x, 3.4, z], [0.16, 6.8, 0.16], "#8b9da8");
      list.add([x, 6.8, z + 0.45], [0.22, 0.16, 1.05], "#8295a0");
      list.add([x, 6.74, z + 0.93], [0.42, 0.08, 0.35], "#fbf6e4");
    }
    // Flags in front of the office.
    for (const [index, x] of [-41.5, -39.6, -37.7].entries()) {
      list.add([x, 4.2, 4.2], [0.1, 8.4, 0.1], "#c7d2d8");
      list.add([x + 0.75, 7.7, 4.2], [1.4, 0.9, 0.03], index === 1 ? "#3578d5" : "#e8eef2");
    }
    return list.items;
  }, []);
  return <group>
    <Instances parts={parts} />
    <Text position={[-17, 2.25, 28.67]} fontSize={0.24} color="#4f7aa1" fontWeight={800} anchorX="center" anchorY="middle" raycast={NO_RAYCAST}>SECURITY</Text>
    <Text position={[-45.5, 0.08, 27.5]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.42} color="#6b8db4" fontWeight={800} anchorX="center" raycast={NO_RAYCAST}>VISITORS</Text>
  </group>;
}

function Parking() {
  const { bodies, cabins, glass } = useMemo(() => {
    const bodyList = new PartList();
    const cabinList = new PartList();
    const glassList = new PartList();
    let seed = 3;
    for (const x of [-62.4, -53.6]) {
      for (let z = -48.5; z <= -11; z += 2.9) {
        seed = (seed * 37 + 11) % 97;
        if (seed % 5 === 0) continue;
        const color = CAR_COLORS[seed % CAR_COLORS.length];
        const facing = x < -58 ? 1 : -1;
        bodyList.add([x + facing * 0.15, 0.55, z], [4.1, 0.78, 1.75], color);
        cabinList.add([x - facing * 0.25, 1.15, z], [2.2, 0.62, 1.55], color);
        glassList.add([x - facing * 0.25, 1.17, z], [2.24, 0.42, 1.59], "#486784");
      }
    }
    return { bodies: bodyList.items, cabins: cabinList.items, glass: glassList.items };
  }, []);
  return <group>
    <Instances parts={bodies} shape="soft" roughness={0.4} metalness={0.25} />
    <Instances parts={cabins} shape="soft" roughness={0.4} metalness={0.25} />
    <Instances parts={glass} shape="soft" roughness={0.15} metalness={0.4} castShadow={false} />
    <Text position={[-58, 0.08, -6.6]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.62} color="#6b8db4" fontWeight={800} anchorX="center" raycast={NO_RAYCAST}>STAFF PARKING</Text>
  </group>;
}

function addTrailer(list: PartList, x: number, z: number) {
  list.add([x, 2.45, z], [2.75, 3.1, 12.4], "#f5f7f8");
  list.add([x, 1.05, z], [2.6, 0.3, 12.2], "#5c7183");
  list.add([x, 2.2, z], [2.78, 0.4, 12.42], "#3a7bd0");
  list.add([x, 4.03, z], [2.8, 0.06, 12.45], "#e1e8ec");
  for (const offset of [-3.9, -5.2]) for (const side of [-1, 1]) list.add([x + side * 1.05, 0.55, z + offset], [0.35, 1.05, 1.05], "#2d3c47", [0, 0, Math.PI / 2]);
  for (const side of [-1, 1]) list.add([x + side * 0.9, 0.5, z + 3.4], [0.14, 1, 0.14], "#6d7f8b");
}

function TrailerYard() {
  const parts = useMemo(() => {
    const list = new PartList();
    for (const [index, x] of [53, 57, 61, 65].entries()) {
      if (index === 2) continue;
      addTrailer(list, x, -32 + (index % 2) * 1.5);
    }
    // A trailer docked at Bay 7 waits for the international sorter lanes.
    addTrailer(list, 38, 2.4);
    // Visitor stalls beside the office entrance.
    for (const x of [-47, -43.6, -40.2]) {
      for (const side of [-1, 1]) list.add([x + side * 1.6, 0.045, 11], [0.09, 0.025, 5], "#f4f7fe");
    }
    list.add([-47, 0.55, 11], [1.75, 0.78, 4.1], "#34506d");
    list.add([-47, 1.15, 10.75], [1.55, 0.62, 2.2], "#34506d");
    list.add([-40.2, 0.55, 11], [1.75, 0.78, 4.1], "#e9eef2");
    list.add([-40.2, 1.15, 10.75], [1.55, 0.62, 2.2], "#e9eef2");
    return list.items;
  }, []);
  return <group>
    <Instances parts={parts} />
    <Text position={[58, 0.08, -6.6]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.62} color="#6b8db4" fontWeight={800} anchorX="center" raycast={NO_RAYCAST}>TRAILER POOL</Text>
    {[[53, -32], [57, -30.5], [65, -30.5]].map(([x, z]) => <Text key={x} position={[x + 1.4, 2.5, z]} rotation={[0, Math.PI / 2, 0]}
      fontSize={brandFontSize(0.72)} color="#2c6dbb" fontWeight={800} anchorX="center" anchorY="middle" raycast={NO_RAYCAST}>{BRAND_WORDMARK}</Text>)}
    <Text position={[39.4, 2.5, 2.4]} rotation={[0, Math.PI / 2, 0]} fontSize={brandFontSize(0.72)} color="#2c6dbb" fontWeight={800} anchorX="center" anchorY="middle" raycast={NO_RAYCAST}>{BRAND_WORDMARK}</Text>
  </group>;
}

function Trees() {
  const { trunks, crowns } = useMemo(() => {
    const trunkList = new PartList();
    const crownList = new PartList();
    for (const [index, [x, z, size]] of TREES.entries()) {
      trunkList.add([x, 1.1 * size, z], [0.37 * size, 2.2 * size, 0.37 * size], "#8a9a82");
      const shade = index % 3 === 0 ? "#7d9f8c" : index % 3 === 1 ? "#789b89" : "#86a693";
      crownList.add([x, 2.65 * size, z], [1.55 * size, 1.55 * size, 1.55 * size], shade, [0, index * 0.7, 0]);
      crownList.add([x + 0.45 * size, 3.25 * size, z - 0.3 * size], [1.05 * size, 1.05 * size, 1.05 * size], "#8eaa97", [0, index * 1.3, 0]);
    }
    // Low hedges along the office frontage.
    for (let x = -43; x <= -32; x += 1.6) crownList.add([x, 0.45, OFFICE.frontZ + 4.6], [0.75, 0.55, 0.75], "#8aa996");
    return { trunks: trunkList.items, crowns: crownList.items };
  }, []);
  return <group>
    <Instances parts={trunks} shape="cylinder" />
    <Instances parts={crowns} shape="crown" roughness={0.9} />
  </group>;
}

function Neighbours() {
  const parts = useMemo(() => {
    const list = new PartList();
    list.add([-92, 2.6, -24], [14, 5.2, 26], "#dce5e8");
    list.add([-92, 5.3, -24], [14.6, 0.2, 26.6], "#f2f6f6");
    list.add([94, 3.4, -18], [16, 6.8, 30], "#dce5e8");
    list.add([94, 6.9, -18], [16.6, 0.2, 30.6], "#f2f6f6");
    list.add([-20, 3.6, -84], [40, 7.2, 14], "#dfe7ea");
    list.add([-20, 7.3, -84], [40.6, 0.2, 14.6], "#f2f6f6");
    list.add([34, 2.4, -82], [22, 4.8, 12], "#dce5e8");
    return list.items;
  }, []);
  return <Instances parts={parts} />;
}

export default function WarehouseCampus({ onGround }: { onGround: (event: ThreeEvent<MouseEvent>) => void }) {
  return <group>
    <Ground onGround={onGround} />
    <Perimeter />
    <Parking />
    <TrailerYard />
    <Trees />
    <Neighbours />
  </group>;
}
