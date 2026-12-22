import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, MapControls, PerformanceMonitor } from "@react-three/drei";
import { EffectComposer, N8AO, Vignette } from "@react-three/postprocessing";
import Text from "./SceneText";
import { Suspense, useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import {
  BoxGeometry,
  Group,
  MathUtils,
  MeshStandardMaterial,
  Vector3,
} from "three";
import WarehouseInterior from "./WarehouseInterior";
import WarehouseArchitecture from "./WarehouseArchitecture";
import WarehouseCampus from "./WarehouseCampus";
import WarehouseHall from "./WarehouseHall";
import { BUILDING, CAMERA } from "@/data/layout";
import VehicleTruck from "./VehicleTruck";
import VehicleForklift from "./VehicleForklift";
import VehicleTricycle from "./VehicleTricycle";
import WarehouseVehicleSelection from "./WarehouseVehicleSelection";
import WarehouseVehicleRoutes from "./WarehouseVehicleRoutes";
import WarehouseTrafficGround from "./WarehouseTrafficGround";
import { getVehicleActivity, type VehicleActivity } from "@/data/vehicleActivity";
import { PlaybackClockProvider, usePlaybackClock } from "./PlaybackClock";
import { LoadingForklift, ReceivingUnload, YardPalletLoad } from "./WarehouseYardOperations";
import { sampleBayTruck, sampleTruckRoute } from "@/data/yardTraffic";
import { sampleCourierRoute } from "@/data/courierTraffic";
import {
  docks,
  forklifts,
  journey,
  packages,
  pallets,
  trucks,
  zones,
  warehouse,
  type WarehouseObject,
  type ViewMode,
} from "@/data/warehouse";

export type Quality = "high" | "balanced";
export type JourneySeek = { stage: number; key: number };

type Props = {
  mode: ViewMode;
  selectedId: string;
  hoveredId: string | null;
  focusKey: number;
  animate: boolean;
  following: boolean;
  journeyRunning: boolean;
  journeyStage: number;
  journeyRunId: number;
  playbackSpeed: number;
  playbackPaused: boolean;
  showcase: boolean;
  quality: Quality;
  journeySeek: JourneySeek | null;
  /** Seconds into the package journey, written every frame for UI progress. */
  journeyClock?: MutableRefObject<number>;
  onReady?: () => void;
  onJourneyStage: (stage: number) => void;
  onJourneyFinish: () => void;
  onManualCamera: () => void;
  onVehicleActivity: (activity: VehicleActivity | null) => void;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
};

const BOX = new BoxGeometry(1, 1, 1);
const UP = new Vector3(0, 1, 0);
const materialCache = new Map<string, MeshStandardMaterial>();

function material(color: string) {
  if (!materialCache.has(color)) {
    materialCache.set(color, new MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.02 }));
  }
  return materialCache.get(color)!;
}

function Block({
  position,
  scale,
  color,
  rotation,
  castShadow = true,
}: {
  position: [number, number, number];
  scale: [number, number, number];
  color: string;
  rotation?: [number, number, number];
  castShadow?: boolean;
}) {
  return (
    <mesh
      geometry={BOX}
      material={material(color)}
      position={position}
      scale={scale}
      rotation={rotation}
      castShadow={castShadow}
      receiveShadow
      dispose={null}
    />
  );
}

function SelectionMark({ position, size = 2.5 }: { position: [number, number, number]; size?: number }) {
  return (
    <mesh position={[position[0], 0.09, position[2]]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[size, size + 0.12, 48]} />
      <meshBasicMaterial color="#2d68e8" transparent opacity={0.8} depthWrite={false} />
    </mesh>
  );
}

function InteractiveGroup({
  object,
  children,
  onSelect,
  onHover,
}: {
  object: WarehouseObject;
  children: React.ReactNode;
  onSelect: Props["onSelect"];
  onHover: Props["onHover"];
}) {
  function click(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    if (event.delta > 2) return;
    onSelect(object.id);
  }
  return (
    <group
      onClick={click}
      onPointerOver={(event) => { event.stopPropagation(); onHover(object.id); }}
      onPointerOut={(event) => { event.stopPropagation(); onHover(null); }}
    >
      {children}
    </group>
  );
}

function BuildingSelection() {
  const pad = 2.2;
  const corners: [number, number, number, number][] = [
    [BUILDING.minX - pad, BUILDING.backZ - pad, 1, 1], [BUILDING.maxX + pad, BUILDING.backZ - pad, -1, 1],
    [BUILDING.minX - pad, BUILDING.frontZ + pad + 1.9, 1, -1], [BUILDING.maxX + pad, BUILDING.frontZ + pad, -1, -1],
  ];
  return <group>
    {corners.map(([x, z, dx, dz]) => <group key={`${x}/${z}`}>
      <mesh position={[x + dx * 3, 0.1, z]} scale={[6, 0.06, 0.28]} geometry={BOX} raycast={() => null}>
        <meshBasicMaterial color="#2d68e8" transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <mesh position={[x, 0.1, z + dz * 3]} scale={[0.28, 0.06, 6]} geometry={BOX} raycast={() => null}>
        <meshBasicMaterial color="#2d68e8" transparent opacity={0.85} depthWrite={false} />
      </mesh>
    </group>)}
  </group>;
}

function WarehouseBuilding({ mode, selected, hovered, onSelect, onHover }: {
  mode: ViewMode; selected: boolean; hovered: boolean; onSelect: Props["onSelect"]; onHover: Props["onHover"];
}) {
  return (
    <InteractiveGroup object={warehouse} onSelect={onSelect} onHover={onHover}>
      <WarehouseArchitecture mode={mode} hovered={hovered && mode === "exterior"} />
      {selected && mode === "exterior" && <BuildingSelection />}
    </InteractiveGroup>
  );
}

function DockDoor({ object, mode, selected, hovered, onSelect, onHover }: {
  object: WarehouseObject; mode: ViewMode; selected: boolean; hovered: boolean; onSelect: Props["onSelect"]; onHover: Props["onHover"];
}) {
  const x = object.position[0];
  const open = object.id === "BAY-01" || object.id === "BAY-05";
  const group = useRef<Group>(null);
  const openness = useRef(0);
  useFrame((_, delta) => {
    openness.current = MathUtils.damp(openness.current, mode === "interior" ? 1 : 0, 2.6, delta);
    if (group.current) {
      group.current.position.y = openness.current * 3.5;
      group.current.visible = openness.current < 0.82;
    }
  });
  return (
    <group ref={group}><InteractiveGroup object={object} onSelect={onSelect} onHover={onHover}>
      {open ? <>
        <Block position={[x, 6.02, -4.03]} scale={[6.7, 0.55, 0.31]} color="#a8bac6" />
        {[5.87, 6.02, 6.17].map((y) => <Block key={y} position={[x, y, -3.85]} scale={[6.5, 0.035, 0.035]} color="#d1dde3" castShadow={false} />)}
        <Block position={[x, 0.025, -3.98]} scale={[6.65, 0.025, 1.04]} color="#d4dee2" castShadow={false} />
      </> : <>
        <Block position={[x, 3.09, -3.96]} scale={[6.7, 6.15, 0.18]} color={hovered || selected ? "#8daecd" : "#9bafbb"} />
        {[0.65, 1.35, 2.1, 2.85, 3.6, 4.35, 5.1, 5.85].map((y) => <Block key={y} position={[x, y, -3.84]} scale={[6.55, 0.055, 0.06]} color="#c8d7df" castShadow={false} />)}
      </>}
      <Block position={[x, 6.48, -3.78]} scale={[7.35, 0.32, 1.1]} color="#2e6fc5" />
      <Block position={[x - 3.6, 2.95, -3.77]} scale={[0.18, 5.8, 0.5]} color="#e9d071" />
      <Block position={[x + 3.6, 2.95, -3.77]} scale={[0.18, 5.8, 0.5]} color="#e9d071" />
      <Block position={[x, 7.14, -3.7]} scale={[1.6, 1.05, 0.12]} color={selected ? "#1d539e" : "#2d6ab3"} />
      <Text position={[x, 7.12, -3.59]} fontSize={0.73} color="#ffffff" fontWeight={800} anchorX="center" anchorY="middle">{object.id.replace("BAY-0", "")}</Text>
      {open && <Text position={[x + 1.12, 7.08, -3.8]} fontSize={0.27} color="#5681a1" fontWeight={700} anchorX="left" anchorY="middle">{object.id === "BAY-01" ? "RECEIVING" : "DISPATCH"}</Text>}
      {selected && <SelectionMark position={[x, 0, -1.4]} size={4.3} />}
    </InteractiveGroup></group>
  );
}

function TruckModel({ object, selected, hovered, onSelect, onHover, elapsed, positions }: {
  object: WarehouseObject; selected: boolean; hovered: boolean; onSelect: Props["onSelect"]; onHover: Props["onHover"];
  elapsed: MutableRefObject<number>; positions: MutableRefObject<Record<string, Vector3>>;
}) {
  const group = useRef<Group>(null);
  const delivered = useRef<Group>(null);
  const bayTruck = object.id === "TRK-2127" || object.id === "TRK-2658";
  const courier = object.id === "TRI-0105";
  const [openRear, setOpenRear] = useState(object.id === "TRK-2127" || object.id === "TRI-0104");
  const [status, setStatus] = useState(object.status);
  useFrame(() => {
    if (!group.current || object.id === "TRI-0104") return;
    const pose = bayTruck ? sampleBayTruck(elapsed.current, object.id === "TRK-2127" ? 0 : 0.5)
      : courier ? sampleCourierRoute(elapsed.current) : sampleTruckRoute(elapsed.current);
    group.current.position.set(...pose.position);
    group.current.rotation.y = pose.rotation;
    group.current.visible = pose.visible;
    positions.current[object.id].set(...pose.position);
    const rearIsOpen = "parked" in pose && pose.parked === true;
    if (rearIsOpen !== openRear) setOpenRear(rearIsOpen);
    if (delivered.current) delivered.current.visible = "hasLoad" in pose && pose.hasLoad === true;
    const nextStatus = getVehicleActivity(object.id, elapsed.current)?.status ?? object.status;
    if (nextStatus !== status) setStatus(nextStatus);
  });
  return (
    <group ref={group} position={object.position} rotation={[0, object.rotation, 0]}>
      <InteractiveGroup object={object} onSelect={onSelect} onHover={onHover}>
        {object.type === "tricycle" ? <VehicleTricycle hovered={hovered} openRear={openRear} driver={courier} showCargo={courier} /> : <VehicleTruck blue={object.id === "TRK-2127"} hovered={hovered} openRear={openRear} />}
        {bayTruck && <>
          <group position={[0, 1.2625, -1.4]}><YardPalletLoad /></group>
          <group ref={delivered} position={[0, 1.2625, -4.745]} rotation={[0, Math.PI, 0]} visible={false}><YardPalletLoad /></group>
        </>}
      </InteractiveGroup>
      <WarehouseVehicleSelection id={object.id} type={object.type === "tricycle" ? "tricycle" : "truck"} selected={selected} hovered={hovered} status={status} />
    </group>
  );
}

function ForkliftModel({ object, selected, hovered, onSelect, onHover, elapsed, positions }: {
  object: WarehouseObject; selected: boolean; hovered: boolean; onSelect: Props["onSelect"]; onHover: Props["onHover"];
  elapsed: MutableRefObject<number>; positions: MutableRefObject<Record<string, Vector3>>;
}) {
  if (object.id === "FL-03") return <InteractiveGroup object={object} onSelect={onSelect} onHover={onHover}>
    <LoadingForklift elapsed={elapsed} hovered={hovered} selected={selected} positions={positions} />
  </InteractiveGroup>;
  return (
    <group position={object.position} rotation={[0, object.rotation, 0]}>
      <InteractiveGroup object={object} onSelect={onSelect} onHover={onHover}>
        <VehicleForklift hovered={hovered} />
      </InteractiveGroup>
      <group position={[0, 0, -0.8]}><WarehouseVehicleSelection id={object.id} type="forklift" selected={selected} hovered={hovered} status="Standby" /></group>
    </group>
  );
}

function PalletModel({ object, selected, hovered, onSelect, onHover }: {
  object: WarehouseObject; selected: boolean; hovered: boolean; onSelect: Props["onSelect"]; onHover: Props["onHover"];
}) {
  const wrapped = object.id.endsWith("2") || object.id.endsWith("3");
  return (
    <group position={object.position} rotation={[0, object.rotation, 0]}>
      <InteractiveGroup object={object} onSelect={onSelect} onHover={onHover}>
        <Block position={[0, 0.13, 0]} scale={[2.7, 0.18, 2.6]} color="#a67846" />
        {[-0.95, 0, 0.95].map((x) => (
          <Block key={x} position={[x, 0.04, 0]} scale={[0.28, 0.14, 2.45]} color="#8e623a" />
        ))}
        {[-0.67, 0.67].flatMap((x) => [-0.65, 0.65].map((z) => (
          <Block key={`${x}-${z}`} position={[x, 0.67, z]} scale={[1.2, 0.86, 1.15]} color={wrapped ? "#c9dce9" : "#bb946c"} />
        )))}
        <Block position={[0, 1.17, 0]} scale={[2.5, 0.1, 2.45]} color={wrapped ? "#5f91ca" : "#cbab81"} />
        {(selected || hovered) && <SelectionMark position={[0, 0, 0]} size={2.1} />}
      </InteractiveGroup>
    </group>
  );
}

function clampToBounds(point: Vector3, mode: ViewMode) {
  const bounds = CAMERA.bounds[mode];
  point.x = MathUtils.clamp(point.x, bounds.minX, bounds.maxX);
  point.y = mode === "interior" ? MathUtils.clamp(point.y, 0, 3.5) : 0;
  point.z = MathUtils.clamp(point.z, bounds.minZ, bounds.maxZ);
  return point;
}

function CameraRig({ mode, selectedId, focusKey, following, showcase, packagePosition, vehiclePositions, onManualCamera }: {
  mode: ViewMode; selectedId: string; focusKey: number; following: boolean; showcase: boolean;
  packagePosition: MutableRefObject<Vector3>; vehiclePositions: MutableRefObject<Record<string, Vector3>>; onManualCamera: () => void;
}) {
  const controls = useRef<React.ComponentRef<typeof MapControls>>(null);
  const { camera } = useThree();
  const playbackClock = usePlaybackClock();
  const target = useRef(new Vector3(...CAMERA.exterior.target));
  const destination = useRef(new Vector3(...CAMERA.exterior.position));
  const flying = useRef(false);
  const lastFocusKey = useRef(focusKey);
  const lastMode = useRef(mode);
  const followOffset = useRef(new Vector3());
  const scratch = useRef(new Vector3());
  const manualCameraState = useRef({ following, onManualCamera });
  useEffect(() => { manualCameraState.current = { following, onManualCamera }; }, [following, onManualCamera]);
  // MapControls reconnects when onStart changes. Keep this callback stable so
  // hover updates and stopping package follow cannot interrupt a pointer drag.
  const handleControlStart = useCallback(() => {
    flying.current = false;
    if (manualCameraState.current.following) manualCameraState.current.onManualCamera();
  }, []);
  const selectedForklift = forklifts.some((item) => item.id === selectedId);
  const selectedTruck = trucks.some((item) => item.id === selectedId);
  const selectedTricycle = trucks.some((item) => item.id === selectedId && item.type === "tricycle");

  useEffect(() => {
    if (!controls.current || (lastFocusKey.current === focusKey && lastMode.current === mode)) return;
    const modeChanged = lastMode.current !== mode;
    lastFocusKey.current = focusKey;
    lastMode.current = mode;
    const overview = () => {
      target.current.set(...CAMERA[mode].target);
      destination.current.set(...CAMERA[mode].position);
      flying.current = true;
    };
    if (modeChanged) return overview();
    const zone = selectedId.startsWith("zone:") ? zones.find((item) => `zone:${item.id}` === selectedId) : undefined;
    if (zone) {
      // Offset slightly right so the zone sits clear of the information card.
      target.current.set(zone.position[0] + 3, 0.5, zone.position[2] + 1);
      const reach = Math.max(zone.size[0], zone.size[1]) * 1.9 + 13;
      destination.current.copy(target.current).add(new Vector3(0.52, 0.86, 0.72).normalize().multiplyScalar(reach));
      flying.current = true;
      return;
    }
    const item = [...docks, ...trucks, ...forklifts, ...pallets, ...packages].find((object) => object.id === selectedId) ?? warehouse;
    if (item.type === "warehouse") return overview();
    const point = selectedId === "PKG-572" ? packagePosition.current.clone() : vehiclePositions.current[item.id]?.clone() ?? new Vector3(...item.position);
    if (item.type === "dock") point.z += 3;
    clampToBounds(point, mode);
    target.current.copy(point);
    const distance = item.type === "dock" ? 34 : item.type === "package" ? 23 : item.type === "forklift" ? 15 : item.type === "tricycle" ? 17 : item.type === "truck" ? 25 : 28;
    const offset = (item.type === "forklift" ? new Vector3(0.95, 0.9, 0.2) : new Vector3(0.57, 0.72, 0.95)).normalize().multiplyScalar(distance);
    destination.current.copy(point).add(offset);
    if (mode === "interior") destination.current.x = Math.min(destination.current.x, CAMERA.bounds.interior.maxX);
    flying.current = true;
  }, [selectedId, focusKey, mode, packagePosition, vehiclePositions]);

  useEffect(() => {
    // Start on the exterior overview composition rather than the world origin.
    controls.current?.target.set(...CAMERA.exterior.target);
    controls.current?.update();
  }, []);

  useEffect(() => {
    // Keep the viewer's chosen side when follow starts; only the distance is normalised.
    if (!following || !controls.current) return;
    followOffset.current.copy(camera.position).sub(controls.current.target);
    followOffset.current.y = 0;
    if (followOffset.current.lengthSq() < 1) followOffset.current.set(11, 0, 16);
    followOffset.current.setLength(19.4);
    followOffset.current.x = Math.max(followOffset.current.x, 4);
    followOffset.current.z = Math.max(followOffset.current.z, 9);
    followOffset.current.setLength(19.4);
    followOffset.current.y = 15;
  }, [following, camera]);

  useFrame((_, delta) => {
    const control = controls.current;
    if (!control) return;
    if (following) {
      const point = packagePosition.current;
      const factor = 1 - Math.exp(-Math.max(playbackClock.current.delta, delta * 0.35) * 3.3);
      control.target.lerp(point, factor);
      scratch.current.copy(point).add(followOffset.current);
      scratch.current.x = Math.min(scratch.current.x, CAMERA.bounds.interior.maxX);
      camera.position.lerp(scratch.current, factor);
      flying.current = false;
    } else if (flying.current) {
      const factor = 1 - Math.exp(-delta * 3.2);
      control.target.lerp(target.current, factor);
      camera.position.lerp(destination.current, factor);
      if (control.target.distanceTo(target.current) < 0.045 && camera.position.distanceTo(destination.current) < 0.06) {
        flying.current = false;
      }
    } else if (showcase) {
      // Slow presentation orbit for recording; real time so playback speed never affects it.
      scratch.current.copy(camera.position).sub(control.target).applyAxisAngle(UP, delta * 0.045);
      camera.position.copy(control.target).add(scratch.current);
    }
    if (!flying.current && !following) {
      const before = control.target.clone();
      clampToBounds(control.target, mode);
      camera.position.add(control.target.clone().sub(before));
    }
    control.update();
  });

  return (
    <MapControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.1}
      minDistance={mode === "interior" ? 11 : selectedForklift ? 9 : selectedTricycle ? 11 : selectedTruck ? 16 : 20}
      maxDistance={mode === "interior" ? 105 : 165}
      minPolarAngle={0.42}
      maxPolarAngle={1.2}
      minAzimuthAngle={-Math.PI * 0.85}
      maxAzimuthAngle={Math.PI * 0.85}
      zoomSpeed={0.85}
      onStart={handleControlStart}
    />
  );
}

function ReadySignal({ onReady }: { onReady?: () => void }) {
  // Mounted only once every suspended asset in the scene has resolved.
  const frames = useRef(0);
  const sent = useRef(false);
  useFrame(() => {
    if (sent.current) return;
    frames.current += 1;
    if (frames.current > 2) { sent.current = true; onReady?.(); }
  });
  return null;
}

function Lighting({ mode, quality }: { mode: ViewMode; quality: Quality }) {
  const interior = mode === "interior";
  const extent = interior ? 58 : 105;
  return <>
    <color attach="background" args={["#e9f0f4"]} />
    <fog attach="fog" args={["#e9f0f4", interior ? 120 : 150, interior ? 260 : 330]} />
    <ambientLight intensity={interior ? 0.22 : 0.26} />
    <hemisphereLight args={["#ffffff", "#9fb1bd", interior ? 0.46 : 0.55]} />
    <directionalLight
      position={[-48, 92, 40]}
      intensity={interior ? 1.7 : 1.85}
      color="#fff5e6"
      castShadow
      shadow-mapSize={quality === "high" ? [4096, 4096] : [2048, 2048]}
      shadow-camera-left={-extent}
      shadow-camera-right={extent}
      shadow-camera-top={extent}
      shadow-camera-bottom={-extent}
      shadow-camera-near={1}
      shadow-camera-far={320}
      shadow-bias={-0.00022}
      shadow-normalBias={0.045}
      shadow-radius={quality === "high" ? 5 : 3}
    />
    {/* Cool sky bounce from the opposite side keeps shadowed faces readable. */}
    <directionalLight position={[60, 40, -50]} intensity={0.28} color="#d8e8ff" />
    <Environment resolution={128} environmentIntensity={0.32} frames={1}>
      <Lightformer form="rect" intensity={2.2} position={[0, 40, 0]} rotation-x={Math.PI / 2} scale={[120, 120, 1]} color="#ffffff" />
      <Lightformer form="rect" intensity={0.9} position={[-60, 18, 30]} rotation-y={Math.PI / 2.4} scale={[90, 30, 1]} color="#eaf2ff" />
      <Lightformer form="rect" intensity={0.6} position={[60, 12, -40]} rotation-y={-Math.PI / 2} scale={[90, 24, 1]} color="#fff2e2" />
    </Environment>
  </>;
}

function Effects({ quality }: { quality: Quality }) {
  if (quality !== "high") return null;
  return <EffectComposer multisampling={4} enableNormalPass={false}>
    <N8AO aoRadius={2.6} distanceFalloff={1.4} intensity={2.2} color="#26394a" halfRes quality="medium" />
    <Vignette offset={0.32} darkness={0.32} eskil={false} />
  </EffectComposer>;
}

function SceneContents({ mode, selectedId, hoveredId, focusKey, animate, following, showcase, quality, journeyRunning, journeyStage, journeyRunId, journeySeek, journeyClock, onJourneyStage, onJourneyFinish, onManualCamera, onVehicleActivity, onSelect, onHover, onReady }: Props) {
  const packagePosition = useRef(new Vector3(...journey[0].position));
  const playbackClock = usePlaybackClock();
  const yardElapsed = useRef(0);
  const reportedActivity = useRef<string | null>(null);
  const vehiclePositions = useRef<Record<string, Vector3>>(Object.fromEntries([...trucks, ...forklifts].map((item) => [item.id, new Vector3(...item.position)])));
  useFrame(() => {
    if (animate && mode === "exterior") yardElapsed.current += playbackClock.current.delta;
    const activity = mode === "exterior" ? getVehicleActivity(selectedId, yardElapsed.current) : null;
    const key = activity ? JSON.stringify(activity) : null;
    if (key !== reportedActivity.current) {
      reportedActivity.current = key;
      onVehicleActivity(activity);
    }
  }, -2);
  return (
    <>
      <Lighting mode={mode} quality={quality} />
      <Suspense fallback={null}>
        <WarehouseCampus onGround={(event) => { if (event.delta <= 2 && mode === "exterior") onSelect(warehouse.id); }} />
        <WarehouseTrafficGround active={mode === "exterior"} />
        <WarehouseVehicleRoutes elapsed={yardElapsed} active={mode === "exterior"} />
        <WarehouseBuilding
          mode={mode}
          selected={selectedId === warehouse.id}
          hovered={hoveredId === warehouse.id}
          onSelect={onSelect}
          onHover={onHover}
        />
        <WarehouseHall active={mode === "interior"} />
        {docks.map((dock) => (
          <DockDoor
            key={dock.id}
            object={dock}
            mode={mode}
            selected={selectedId === dock.id}
            hovered={hoveredId === dock.id}
            onSelect={onSelect}
            onHover={onHover}
          />
        ))}
        {trucks.map((truck) => (
          <TruckModel
            key={truck.id}
            object={truck}
            selected={selectedId === truck.id}
            hovered={hoveredId === truck.id}
            onSelect={onSelect}
            onHover={onHover}
            elapsed={yardElapsed}
            positions={vehiclePositions}
          />
        ))}
        {forklifts.map((forklift) => (
          <ForkliftModel
            key={forklift.id}
            object={forklift}
            selected={selectedId === forklift.id}
            hovered={hoveredId === forklift.id}
            onSelect={onSelect}
            onHover={onHover}
            elapsed={yardElapsed}
            positions={vehiclePositions}
          />
        ))}
        {pallets.map((pallet) => (
          <PalletModel
            key={pallet.id}
            object={pallet}
            selected={selectedId === pallet.id}
            hovered={hoveredId === pallet.id}
            onSelect={onSelect}
            onHover={onHover}
          />
        ))}
        <ReceivingUnload elapsed={yardElapsed} active={animate && mode === "exterior"} />
        <WarehouseInterior
          active={mode === "interior"}
          stage={journeyStage}
          selectedId={selectedId}
          hoveredId={hoveredId}
          following={following}
          running={journeyRunning}
          runId={journeyRunId}
          seek={journeySeek}
          clock={journeyClock}
          positionRef={packagePosition}
          onSelect={onSelect}
          onHover={onHover}
          onStage={onJourneyStage}
          onFinish={onJourneyFinish}
        />
        <ReadySignal onReady={onReady} />
      </Suspense>
      <CameraRig mode={mode} selectedId={selectedId} focusKey={focusKey} following={following} showcase={showcase} packagePosition={packagePosition} vehiclePositions={vehiclePositions} onManualCamera={onManualCamera} />
      <Effects quality={quality} />
    </>
  );
}

export default function WarehouseScene(props: Props) {
  const cursor = props.hoveredId ? "pointer" : "grab";
  const [dpr, setDpr] = useState(props.quality === "high" ? 1.75 : 1.25);
  useEffect(() => { setDpr(props.quality === "high" ? 1.75 : 1.25); }, [props.quality]);
  return (
    <Canvas
      shadows="soft"
      dpr={dpr}
      camera={{ position: CAMERA.exterior.position, fov: 40, near: 0.5, far: 420 }}
      gl={{ antialias: true, powerPreference: "high-performance", stencil: false }}
      style={{ cursor }}
      onCreated={({ camera }) => camera.lookAt(...CAMERA.exterior.target)}
      onPointerMissed={() => { if (props.mode === "exterior") props.onSelect(warehouse.id); }}
    >
      {/* Lower pixel density automatically on devices that cannot keep up. */}
      <PerformanceMonitor onDecline={() => setDpr((value) => Math.max(1, value - 0.25))} onIncline={() => setDpr((value) => Math.min(props.quality === "high" ? 1.75 : 1.25, value + 0.25))} />
      <PlaybackClockProvider speed={props.playbackSpeed} paused={props.playbackPaused}>
        <SceneContents {...props} />
      </PlaybackClockProvider>
    </Canvas>
  );
}
