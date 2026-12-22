import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Group, MathUtils, type Material } from "three";
import Text from "./SceneText";
import { Instances, PartList } from "./Instanced";
import { BRAND_INITIAL, BRAND_WORDMARK, brandFontSize } from "@/config/demo";
import { BUILDING, BUILDING_CENTER_Z, BUILDING_DEPTH, BUILDING_WIDTH, DOCK_X, OFFICE } from "@/data/layout";
import type { ViewMode } from "@/data/warehouse";

const { minX, maxX, backZ, frontZ, height: H, wall: W } = BUILDING;
const DOOR_HALF = 3.35;
const BAND_Y = 6.9;

/** Fade a cut-away group upward when the camera enters the building. */
function useCutaway(mode: ViewMode, rise: number, speed = 2.4) {
  const group = useRef<Group>(null);
  const openness = useRef(0);
  useFrame((_, delta) => {
    const target = mode === "interior" ? 1 : 0;
    if (!group.current) return;
    if (Math.abs(openness.current - target) < 0.0005 && group.current.userData.settled === target) return;
    openness.current = MathUtils.damp(openness.current, target, speed, delta);
    const value = openness.current;
    group.current.position.y = value * rise;
    group.current.visible = value < 0.985;
    const opacity = Math.max(0, 1 - value * 1.35);
    group.current.traverse((child) => {
      const surface = (child as unknown as { material?: Material | Material[] }).material;
      if (!surface) return;
      for (const item of Array.isArray(surface) ? surface : [surface]) {
        item.transparent = true;
        item.opacity = opacity * ((item.userData.baseOpacity as number | undefined) ?? 1);
        item.depthWrite = value < 0.45;
      }
    });
    group.current.userData.settled = Math.abs(openness.current - target) < 0.0005 ? target : -1;
  });
  return group;
}

function wallSegments(from: number, to: number, openings: number[]) {
  const segments: [number, number][] = [];
  let cursor = from;
  for (const center of [...openings].sort((a, b) => a - b)) {
    const start = center - DOOR_HALF;
    if (start > cursor) segments.push([cursor, start]);
    cursor = Math.max(cursor, center + DOOR_HALF);
  }
  if (cursor < to) segments.push([cursor, to]);
  return segments;
}

/** Permanent walls and slab. Inside faces stay visible in the cut-away view. */
function Shell({ hovered }: { hovered: boolean }) {
  const parts = useMemo(() => {
    const list = new PartList();
    const wallColor = hovered ? "#f5f9fc" : "#eef2f4";
    list.add([0, 0.2, BUILDING_CENTER_Z], [BUILDING_WIDTH + 0.7, 0.5, BUILDING_DEPTH + 0.3], "#e9eff0");
    list.add([0, H / 2, backZ - W / 2], [BUILDING_WIDTH + W * 2, H, W], wallColor);
    const leftDepth = OFFICE.backZ - backZ;
    list.add([minX - W / 2, H / 2, backZ + leftDepth / 2], [W, H, leftDepth + W], wallColor);
    // Office floor projects in front of the dock wall.
    list.add([(OFFICE.minX + OFFICE.maxX) / 2, 0.2, (OFFICE.frontZ + frontZ) / 2], [OFFICE.maxX - OFFICE.minX + 0.35, 0.5, frontZ - OFFICE.frontZ + 0.2], "#e9eff0");
    list.add([maxX + W / 2, H / 2, BUILDING_CENTER_Z], [W, H, BUILDING_DEPTH + W], wallColor);
    // Concrete plinth and a darker reveal line make the volume sit on the ground.
    list.add([0, 0.42, backZ - W - 0.06], [BUILDING_WIDTH + W * 2 + 0.3, 0.84, 0.14], "#c7d3d8");
    list.add([maxX + W + 0.06, 0.42, BUILDING_CENTER_Z], [0.14, 0.84, BUILDING_DEPTH + W * 2], "#c7d3d8");
    list.add([minX - W - 0.06, 0.42, (backZ + OFFICE.backZ) / 2], [0.14, 0.84, OFFICE.backZ - backZ + W * 2], "#c7d3d8");
    // Exterior standing-seam cladding ribs.
    for (let x = minX + 1.4; x < maxX - 0.6; x += 1.8) list.add([x, H / 2 + 0.4, backZ - W - 0.05], [0.12, H - 0.8, 0.1], "#dfe7eb");
    for (const side of [-1, 1]) {
      // The office annex replaces the left wall's front portion.
      const end = side < 0 ? OFFICE.backZ - 0.4 : frontZ - 0.6;
      for (let z = backZ + 1.4; z < end; z += 1.8) list.add([side * (maxX + W + 0.05), H / 2 + 0.4, z], [0.1, H - 0.8, 0.12], "#dfe7eb");
      // Blue corporate stripe wraps the side walls.
      const stripeEnd = side < 0 ? OFFICE.backZ : frontZ + 0.2;
      list.add([side * (maxX + W + 0.08), BAND_Y, (backZ - 0.2 + stripeEnd) / 2], [0.06, 0.24, stripeEnd - backZ + 0.2], "#3a7bd0");
      // Clerestory glazing on the side walls.
      for (let z = backZ + 4; z + 6.2 < end; z += 7.6) {
        list.add([side * (maxX + W + 0.04), 8.9, z + 3], [0.08, 1.7, 6.2], "#b9d3e3");
      }
    }
    list.add([0, BAND_Y, backZ - W - 0.08], [BUILDING_WIDTH + 0.4, 0.24, 0.06], "#3a7bd0");
    for (let x = minX + 4; x < maxX - 4; x += 8.4) list.add([x + 4.2, 8.9, backZ - W - 0.04], [7, 1.7, 0.08], "#b9d3e3");
    return list.items;
  }, [hovered]);
  return <Instances parts={parts} />;
}

/** Interior-only wall dressing: steel columns, glazing bands and signage. */
export function InteriorWalls() {
  const parts = useMemo(() => {
    const list = new PartList();
    const inner = backZ + 0.03;
    list.add([0, 0.78, inner], [BUILDING_WIDTH, 0.6, 0.08], "#d4e0e5");
    list.add([0, 7.2, inner], [BUILDING_WIDTH, 0.08, 0.06], "#d8e3e7");
    list.add([0, 10.3, inner], [BUILDING_WIDTH, 0.18, 0.1], "#9fb9ca");
    for (let x = minX + 4; x < maxX - 4; x += 8.4) {
      list.add([x + 4.2, 8.9, inner + 0.02], [7.2, 2.1, 0.06], "#c9dce5");
      list.add([x + 4.2, 8.9, inner + 0.06], [6.9, 1.85, 0.025], "#bcd4e0");
      list.add([x + 4.2, 8.9, inner + 0.1], [0.08, 2.05, 0.05], "#f2f7f7");
    }
    for (let x = minX + 0.4; x <= maxX - 0.3; x += 8.4) list.add([x, H / 2, inner + 0.25], [0.42, H, 0.42], "#c3d3db");
    for (const side of [-1, 1]) {
      const wallX = side * (maxX - 0.03);
      if (side < 0) {
        list.add([wallX, 0.78, (backZ + OFFICE.backZ) / 2], [0.08, 0.6, OFFICE.backZ - backZ], "#d4e0e5");
      } else {
        list.add([wallX, 0.78, BUILDING_CENTER_Z], [0.08, 0.6, BUILDING_DEPTH], "#d4e0e5");
      }
      list.add([wallX, 10.3, BUILDING_CENTER_Z], [0.1, 0.18, BUILDING_DEPTH], "#9fb9ca");
      for (let z = backZ + 4; z < frontZ - 4; z += 7.6) {
        list.add([wallX - side * 0.02, 8.9, z + 3], [0.06, 2.1, 6.4], "#c9dce5");
        list.add([wallX - side * 0.06, 8.9, z + 3], [0.025, 1.85, 6.1], "#bcd4e0");
      }
      for (let z = backZ + 0.4; z < frontZ; z += 7.6) list.add([wallX - side * 0.25, H / 2, z], [0.42, H, 0.42], "#c3d3db");
    }
    return list.items;
  }, []);
  return <group>
    <Instances parts={parts} castShadow={false} />
    <Text position={[-24, 8.9, backZ + 0.2]} fontSize={brandFontSize(0.78)} color="#467ba1" fontWeight={800} anchorX="center" anchorY="middle">{BRAND_WORDMARK}  /  WH-01</Text>
    <Text position={[0, 6.1, backZ + 0.2]} fontSize={0.62} color="#5d84a2" fontWeight={800} letterSpacing={0.12} anchorX="center" anchorY="middle">HIGH-BAY RESERVE STORAGE · ZONE A</Text>
    <Text position={[24, 8.9, backZ + 0.2]} fontSize={0.42} color="#7896a7" fontWeight={700} letterSpacing={0.08} anchorX="center" anchorY="middle">SUPPLYTRACE · WAREHOUSE 1</Text>
    <Text position={[maxX - 0.2, 6.1, -24]} rotation={[0, -Math.PI / 2, 0]} fontSize={0.58} color="#5d84a2" fontWeight={800} letterSpacing={0.12} anchorX="center" anchorY="middle">ISSUE &amp; DISPATCH</Text>
    <Text position={[minX + 0.2, 6.1, -23]} rotation={[0, Math.PI / 2, 0]} fontSize={0.58} color="#5d84a2" fontWeight={800} letterSpacing={0.12} anchorX="center" anchorY="middle">INBOUND STAGING</Text>
  </group>;
}

/** Front elevation: dock wall, brand band and the glazed office annex. */
function Facade() {
  const solid = useMemo(() => {
    const list = new PartList();
    const z = frontZ;
    for (const [from, to] of wallSegments(OFFICE.maxX, maxX + W, [...DOCK_X])) {
      list.add([(from + to) / 2, BAND_Y / 2, z], [to - from, BAND_Y, 0.25], "#f0f3f4");
    }
    const bandFrom = OFFICE.maxX;
    const bandWidth = maxX + W - bandFrom;
    list.add([bandFrom + bandWidth / 2, (BAND_Y + H) / 2, z], [bandWidth, H - BAND_Y, 0.25], "#f0f3f4");
    list.add([bandFrom + bandWidth / 2, BAND_Y + 0.12, z + 0.16], [bandWidth, 0.24, 0.08], "#3777d0");
    list.add([bandFrom + bandWidth / 2, H + 0.12, z], [bandWidth + 0.2, 0.24, 0.5], "#dfe8ec");
    // Pilasters between bays add rhythm to the long elevation.
    for (const x of [OFFICE.maxX + 0.4, ...DOCK_X.map((dock) => dock + DOOR_HALF + 0.55), maxX + 0.05]) {
      list.add([x, H / 2, z + 0.16], [0.42, H, 0.3], "#d7e2e9");
    }
    // Brand panel.
    list.add([2, 9.05, z + 0.4], [27, 2.5, 0.16], "#f8fbfb");
    list.add([2, 7.72, z + 0.4], [27, 0.08, 0.17], "#d5e2ea");
    list.add([-9.6, 9.05, z + 0.5], [1.55, 1.55, 0.12], "#3375c5");
    // Office annex shell: solid spandrel, roof edge and corner fins.
    const { minX: ox, maxX: oxMax, frontZ: oz, backZ: ob, height: oh } = OFFICE;
    const ow = oxMax - ox;
    list.add([(ox + oxMax) / 2, oh - 0.55, oz], [ow + 0.3, 1.1, 0.34], "#e9eff1");
    list.add([(ox + oxMax) / 2, 0.35, oz], [ow + 0.3, 0.7, 0.4], "#c9d5da");
    list.add([ox - 0.17, oh - 0.55, (oz + ob) / 2], [0.34, 1.1, oz - ob], "#e9eff1");
    list.add([oxMax, oh / 2, oz + 0.05], [0.5, oh, 0.5], "#dfe7eb");
    list.add([ox - 0.12, oh / 2, oz + 0.05], [0.5, oh, 0.5], "#dfe7eb");
    list.add([oxMax + 0.2, H / 2, (oz + frontZ) / 2], [0.4, H, frontZ - oz], "#e9eff1");
    list.add([oxMax + 0.1, oh - 0.6, (oz + ob) / 2], [0.3, 1.2, oz - ob], "#e9eff1");
    list.add([(ox + oxMax) / 2, oh - 0.6, ob], [ow + 0.3, 1.2, 0.3], "#e9eff1");
    // Entrance canopy.
    list.add([-37, 3.55, oz + 1.6], [7.2, 0.22, 3.4], "#f6f9fa");
    list.add([-37, 3.43, oz + 3.28], [7.2, 0.18, 0.06], "#3777d0");
    for (const x of [-40.3, -33.7]) list.add([x, 1.75, oz + 3], [0.16, 3.5, 0.16], "#8aa0ad");
    list.add([-37, 0.06, oz + 1.6], [6.4, 0.12, 3.2], "#dfe6ea");
    return list.items;
  }, []);
  const glass = useMemo(() => {
    const list = new PartList();
    const { minX: ox, maxX: oxMax, frontZ: oz, backZ: ob, height: oh } = OFFICE;
    list.add([(ox + oxMax) / 2, (oh - 1.1) / 2 + 0.35, oz], [oxMax - ox, oh - 1.45, 0.12], "#7fa9cf");
    list.add([ox - 0.12, (oh - 1.1) / 2 + 0.35, (oz + ob) / 2], [0.12, oh - 1.45, oz - ob], "#86afd3");
    return list.items;
  }, []);
  const mullions = useMemo(() => {
    const list = new PartList();
    const { minX: ox, maxX: oxMax, frontZ: oz, backZ: ob, height: oh } = OFFICE;
    for (let x = ox + 1.75; x < oxMax - 0.5; x += 1.75) list.add([x, oh / 2, oz + 0.09], [0.1, oh - 1.1, 0.1], "#e8eef1");
    for (let z = oz - 1.75; z > ob + 0.5; z -= 1.75) list.add([ox - 0.2, oh / 2, z], [0.1, oh - 1.1, 0.1], "#e8eef1");
    for (const y of [3.9, 7.6]) {
      list.add([(ox + oxMax) / 2, y, oz + 0.1], [oxMax - ox, 0.28, 0.14], "#e8eef1");
      list.add([ox - 0.2, y, (oz + ob) / 2], [0.14, 0.28, oz - ob], "#e8eef1");
    }
    return list.items;
  }, []);
  return <group>
    <Instances parts={solid} />
    <Instances parts={glass} roughness={0.12} metalness={0.4} transparent opacity={0.72} castShadow={false} />
    <Instances parts={mullions} castShadow={false} />
    <Text position={[-9.6, 9.02, frontZ + 0.58]} fontSize={0.98} color="#ffffff" fontWeight={800} anchorX="center" anchorY="middle">{BRAND_INITIAL}</Text>
    <Text position={[-1.4, 9.05, frontZ + 0.5]} fontSize={brandFontSize(1.5)} color="#2c6dbb" fontWeight={800} letterSpacing={0.04} anchorX="center" anchorY="middle">{BRAND_WORDMARK}</Text>
    <Text position={[10.2, 9.05, frontZ + 0.5]} fontSize={0.46} color="#6e8799" fontWeight={700} letterSpacing={0.1} anchorX="center" anchorY="middle">WAREHOUSE 1</Text>
    <Text position={[(OFFICE.minX + OFFICE.maxX) / 2, OFFICE.height - 0.55, OFFICE.frontZ + 0.2]} fontSize={0.5} color="#3a6f9f" fontWeight={800} letterSpacing={0.14} anchorX="center" anchorY="middle">OPERATIONS CENTRE</Text>
  </group>;
}

function Roof() {
  const deck = useMemo(() => {
    const list = new PartList();
    list.add([0, H + 0.2, BUILDING_CENTER_Z], [BUILDING_WIDTH + 1, 0.4, BUILDING_DEPTH + 0.6], "#dae3e8");
    list.add([0, H + 0.43, BUILDING_CENTER_Z], [BUILDING_WIDTH - 0.4, 0.08, BUILDING_DEPTH - 0.4], "#f6f8f8");
    // Parapet.
    list.add([0, H + 0.75, frontZ + 0.05], [BUILDING_WIDTH + 1, 0.7, 0.32], "#e6edf0");
    list.add([0, H + 0.75, backZ - 0.25], [BUILDING_WIDTH + 1, 0.7, 0.32], "#e6edf0");
    for (const side of [-1, 1]) list.add([side * (maxX + 0.3), H + 0.75, BUILDING_CENTER_Z], [0.32, 0.7, BUILDING_DEPTH + 0.6], "#e6edf0");
    // Office roof.
    const { minX: ox, maxX: oxMax, frontZ: oz, backZ: ob, height: oh } = OFFICE;
    list.add([(ox + oxMax) / 2, oh + 0.12, (oz + ob) / 2], [oxMax - ox + 0.6, 0.24, oz - ob + 0.4], "#e2eaee");
    // Rooftop plant: air handlers with fan tops.
    for (const [x, z] of [[-5.5, -10.5], [0, -10.5], [5.5, -10.5], [-30, -44.5]] as const) {
      list.add([x, H + 1.05, z], [4.2, 1.5, 2.8], "#c9d6dc");
      list.add([x, H + 1.82, z], [4.3, 0.08, 2.9], "#e8eef1");
      list.add([x - 0.9, H + 1.9, z], [1.5, 0.12, 1.5], "#93a8b4");
      list.add([x + 0.9, H + 1.9, z], [1.5, 0.12, 1.5], "#93a8b4");
    }
    // Walkway pavers.
    for (let x = -40; x <= 40; x += 2.4) list.add([x, H + 0.5, -26.6], [1.9, 0.05, 1.2], "#d7dfe3");
    return list.items;
  }, []);
  const skylights = useMemo(() => {
    const list = new PartList();
    for (const x of [-37, -26, -15, 15, 26, 37]) {
      list.add([x, H + 0.62, -15.5], [2.2, 0.28, 16], "#b6d5ec");
      list.add([x, H + 0.52, -15.5], [2.6, 0.12, 16.4], "#e1e9ed");
    }
    return list.items;
  }, []);
  const solar = useMemo(() => {
    const list = new PartList();
    for (let z = -47.5; z <= -28.5; z += 2.05) {
      for (const [start, end] of [[-41, -3], [3, 22], [31, 41]] as const) {
        for (let x = start; x <= end; x += 1.92) {
          list.add([x, H + 0.82, z], [1.8, 0.08, 1.45], "#47678f", [-0.24, 0, 0]);
        }
      }
    }
    return list.items;
  }, []);
  return <group>
    <Instances parts={deck} />
    {/* Roof-painted wordmark, visible from the air. */}
    <Text position={[0, H + 0.49, -19.6]} rotation={[-Math.PI / 2, 0, 0]} fontSize={brandFontSize(4.6)} color="#3a78c9" fontWeight={800} letterSpacing={0.06} anchorX="center" anchorY="middle">{BRAND_WORDMARK}</Text>
    <Instances parts={skylights} roughness={0.2} metalness={0.25} castShadow={false} />
    <Instances parts={solar} roughness={0.28} metalness={0.5} castShadow={false} />
  </group>;
}

export default function WarehouseArchitecture({ mode, hovered }: { mode: ViewMode; hovered: boolean }) {
  const front = useCutaway(mode, 3.5);
  const roof = useCutaway(mode, 6);
  return <group>
    <Shell hovered={hovered} />
    {mode === "interior" && <InteriorWalls />}
    <group ref={front}><Facade /></group>
    <group ref={roof}><Roof /></group>
  </group>;
}
