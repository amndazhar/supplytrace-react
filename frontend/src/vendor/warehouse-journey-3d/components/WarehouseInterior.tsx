import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Billboard, Html, Line } from "@react-three/drei";
import Text from "./SceneText";
import { useRef, type MutableRefObject } from "react";
import { Color, Group, MathUtils, Vector3 } from "three";
import { journey, packages, zones } from "@/data/warehouse";
import { inspectionLift, operationCycle, operationDwell, operationTransfer, parcelHeightRatio, type OperationState } from "@/data/operations";
import { Part, SoftPart } from "./WarehouseMiniatures";
import WarehouseStations from "./WarehouseStations";
import { usePlaybackClock } from "./PlaybackClock";
import { trackedStore, useTrackedOrder } from "@/data/tracked";

function ZonePad({ zone, selected, hovered, current, onSelect, onHover }: {
  zone: (typeof zones)[number]; selected: boolean; hovered: boolean; current: boolean;
  onSelect: (id: string) => void; onHover: (id: string | null) => void;
}) {
  const [width, depth] = zone.size;
  const [x, , z] = zone.position;
  const id = `zone:${zone.id}`;
  const edge = selected ? "#2f72c8" : hovered ? "#5b95d6" : current ? "#6fa3d8" : "#8bb0d2";
  const edgeWidth = selected ? 0.2 : hovered || current ? 0.15 : 0.11;
  function click(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    if (event.delta > 2) return;
    onSelect(id);
  }
  return (
    <group>
      <mesh position={[x, 0.47, z]} scale={[width, 0.055, depth]} receiveShadow onClick={click}
        onPointerOver={(event) => { event.stopPropagation(); onHover(id); }}
        onPointerOut={(event) => { event.stopPropagation(); onHover(null); }}>
        <boxGeometry />
        <meshStandardMaterial color={hovered || selected ? lighten(zone.color) : zone.color} roughness={0.86} />
      </mesh>
      <Part p={[x, 0.505, z - depth / 2]} s={[width, 0.025, edgeWidth]} c={edge} shadow={false} />
      <Part p={[x, 0.505, z + depth / 2]} s={[width, 0.025, edgeWidth]} c={edge} shadow={false} />
      <Part p={[x - width / 2, 0.505, z]} s={[edgeWidth, 0.025, depth]} c={edge} shadow={false} />
      <Part p={[x + width / 2, 0.505, z]} s={[edgeWidth, 0.025, depth]} c={edge} shadow={false} />
      <Part p={[x - width / 2 + 0.8, 0.53, z + depth / 2 - 0.85]} s={[1.1, 0.05, 0.92]} c={current || selected ? "#2563b3" : "#3c7bc5"} shadow={false} />
      <Text position={[x - width / 2 + 0.8, 0.57, z + depth / 2 - 0.85]} rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.45} color="#ffffff" fontWeight={800} anchorX="center" anchorY="middle">{zone.number}</Text>
      <Text position={[x + 0.7, 0.55, z + depth / 2 - 0.82]} rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.6} color="#35658b" fontWeight={800} anchorX="center" anchorY="middle">{zone.name.toUpperCase()}</Text>
    </group>
  );
}

const lightCache = new Map<string, string>();
function lighten(color: string) {
  if (!lightCache.has(color)) lightCache.set(color, `#${new Color(color).lerp(new Color("#ffffff"), 0.35).getHexString()}`);
  return lightCache.get(color)!;
}

function JourneyPackage({ active, selected, hovered, following, running, runId, seek, clock, positionRef, operation, onSelect, onHover, onStage, onFinish }: {
  active: boolean; selected: boolean; hovered: boolean; following: boolean; running: boolean; runId: number;
  seek: { stage: number; key: number } | null;
  clock?: MutableRefObject<number>;
  positionRef: MutableRefObject<Vector3>;
  operation: MutableRefObject<OperationState>;
  onSelect: (id: string) => void; onHover: (id: string | null) => void;
  onStage: (stage: number) => void; onFinish: () => void;
}) {
  const group = useRef<Group>(null);
  const parcel = useRef<Group>(null);
  const leftFlap = useRef<Group>(null);
  const rightFlap = useRef<Group>(null);
  const rearFlap = useRef<Group>(null);
  const frontFlap = useRef<Group>(null);
  const product = useRef<Group>(null);
  const tape = useRef<Group>(null);
  const shippingLabel = useRef<Group>(null);
  const elapsed = useRef(0);
  const previousRun = useRef(runId);
  const previousSeek = useRef(seek?.key ?? 0);
  const previousStage = useRef(-1);
  const finished = useRef(false);
  const pointerStart = useRef<[number, number] | null>(null);
  const playbackClock = usePlaybackClock();
  const tracked = useTrackedOrder();

  useFrame(() => {
    // SupplyTrace: the journey ends at the furthest stage the tracked order has really reached.
    const last = Math.max(0, Math.min(5, trackedStore.get().stopAt));
    const delta = playbackClock.current.delta;
    if (!group.current) return;
    if (previousRun.current !== runId) {
      previousRun.current = runId;
      elapsed.current = 0;
      previousStage.current = -1;
      finished.current = false;
      group.current.position.set(...journey[0].position);
      operation.current = { stage: 0, progress: 0, working: false };
    }
    if (seek && seek.key !== previousSeek.current) {
      // Jump to the start of a stage: the package lands at that station and work begins.
      previousSeek.current = seek.key;
      elapsed.current = seek.stage * operationCycle;
      previousStage.current = -1;
      finished.current = false;
      group.current.position.set(...journey[seek.stage].position);
    }
    // Pausing the exterior view preserves elapsed time. Camera follow is
    // independent, so dragging or stopping follow never pauses this sequence.
    if (active && running && !finished.current) {
      elapsed.current += delta;
      const sequenceStage = Math.min(last, Math.floor(elapsed.current / operationCycle));
      const local = elapsed.current - sequenceStage * operationCycle;
      operation.current.stage = sequenceStage;
      operation.current.progress = MathUtils.clamp(local / operationDwell, 0, 1);
      operation.current.working = local <= operationDwell;
      if (sequenceStage !== previousStage.current) {
        previousStage.current = sequenceStage;
        onStage(sequenceStage);
      }
      if (sequenceStage === last) {
        group.current.position.set(...journey[last].position);
        if (local >= operationDwell && !finished.current) { finished.current = true; onFinish(); }
      } else {
        const amount = MathUtils.smoothstep(MathUtils.clamp((local - operationDwell) / operationTransfer, 0, 1), 0, 1);
        const from = journey[sequenceStage].position;
        const to = journey[sequenceStage + 1].position;
        group.current.position.set(
          MathUtils.lerp(from[0], to[0], amount),
          MathUtils.lerp(from[1], to[1], amount) + Math.sin(amount * Math.PI) * 0.22,
          MathUtils.lerp(from[2], to[2], amount),
        );
      }
    } else {
      operation.current.working = false;
    }
    const current = operation.current;
    const progress = current.progress;
    const targetScale = current.stage >= 3 ? MathUtils.lerp(1, 1.14, current.stage === 3 ? MathUtils.smoothstep(progress, 0.15, 0.8) : 1) : 1;
    if (parcel.current) {
      const scale = MathUtils.damp(parcel.current.scale.x, targetScale, 7, delta);
      parcel.current.scale.set(scale, scale * parcelHeightRatio, scale);
      // Growing the carton keeps its bottom on the work surface.
      parcel.current.position.y = (scale * parcelHeightRatio - 1) * 0.55;
    }
    const opened = current.stage === 2 ? MathUtils.smoothstep(progress, 0.02, 0.24)
      : current.stage === 3 ? 1
      : current.stage === 4 ? 1 - MathUtils.smoothstep(progress, 0.16, 0.56) : 0;
    if (leftFlap.current) leftFlap.current.rotation.z = opened * 2.96;
    if (rightFlap.current) rightFlap.current.rotation.z = -opened * 2.96;
    if (rearFlap.current) rearFlap.current.rotation.x = -opened * 2.94;
    if (frontFlap.current) frontFlap.current.rotation.x = opened * 2.94;
    if (product.current) {
      product.current.visible = current.stage >= 2 && current.stage <= 4;
      const lift = current.stage === 2 ? Math.sin(MathUtils.smoothstep(progress, 0.22, 0.94) * Math.PI) * inspectionLift : 0;
      product.current.position.y = 0.27 + lift;
    }
    if (tape.current) tape.current.visible = current.stage < 2 || current.stage > 4 || (current.stage === 4 && progress > 0.6);
    if (shippingLabel.current) shippingLabel.current.visible = current.stage > 4 || (current.stage === 4 && progress > 0.79);
    positionRef.current.copy(group.current.position);
    if (clock) clock.current = elapsed.current;
  });
  function click(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    if (event.delta > 2) return;
    onSelect(packages[0].id);
  }
  return (
    <group ref={group} position={journey[0].position}
      onClick={click}
      onPointerOver={(event) => { event.stopPropagation(); onHover(packages[0].id); }}
      onPointerOut={(event) => { event.stopPropagation(); onHover(null); }}
    >
      {active && <Html center position={[0, 0, 0]}>
        <button
          type="button"
          aria-label={`Select ${tracked.label}`}
          onPointerDown={(event) => { pointerStart.current = [event.clientX, event.clientY]; }}
          onClick={(event) => {
            event.stopPropagation();
            const start = pointerStart.current;
            pointerStart.current = null;
            if (event.detail > 0 && start && Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 2) return;
            onSelect(packages[0].id);
          }}
          style={{ width: 54, height: 54, border: 0, padding: 0, background: "transparent", cursor: "pointer" }}
        />
      </Html>}
      <group ref={parcel}>
        <SoftPart p={[0, -0.5, 0]} s={[1.35, 0.1, 1.18]} c="#b68b60" />
        <SoftPart p={[-0.64, 0, 0]} s={[0.07, 1.1, 1.18]} c={hovered ? "#d8b994" : "#c29a6b"} />
        <SoftPart p={[0.64, 0, 0]} s={[0.07, 1.1, 1.18]} c="#c29a6b" />
        <SoftPart p={[0, 0, -0.555]} s={[1.22, 1.1, 0.07]} c="#bc9365" />
        <SoftPart p={[0, 0, 0.555]} s={[1.22, 1.1, 0.07]} c="#c9a376" />
        <Part p={[0, -0.435, 0]} s={[1.18, 0.035, 1.02]} c="#e8d4b5" shadow={false} />
        <group ref={rearFlap} position={[0, 0.55, -0.59]}><Part p={[0, 0, 0.175]} s={[1.28, 0.04, 0.35]} c="#b99265" /></group>
        <group ref={frontFlap} position={[0, 0.55, 0.59]}><Part p={[0, 0, -0.295]} s={[1.28, 0.04, 0.59]} c="#c9a376" /></group>
        <group ref={leftFlap} position={[-0.675, 0.58, 0]}><Part p={[0.3375, 0, 0]} s={[0.675, 0.035, 1.18]} c="#c29a6b" /></group>
        <group ref={rightFlap} position={[0.675, 0.58, 0]}><Part p={[-0.3375, 0, 0]} s={[0.675, 0.035, 1.18]} c="#cba778" /></group>
        <group ref={product} visible={false} position={[0, 0.27, 0]}>
          <SoftPart p={[0, 0, 0]} s={[0.53, 0.25, 0.42]} c="#739db7" />
          <Part p={[0, 0.13, 0]} s={[0.32, 0.018, 0.25]} c="#deebf0" shadow={false} />
        </group>
        <group ref={tape}><Part p={[0, 0.61, 0]} s={[0.17, 0.025, 1.19]} c="#edd9b8" shadow={false} /></group>
        <group ref={shippingLabel} visible={false}>
          <Part p={[0, 0.02, 0.6]} s={[0.65, 0.42, 0.035]} c="#f5f7f4" shadow={false} />
          <Part p={[-0.1, 0.12, 0.625]} s={[0.32, 0.035, 0.01]} c="#5789c6" shadow={false} />
          {[-0.2, -0.13, -0.06, 0.02, 0.09, 0.17].map((x, index) => <Part key={x} p={[x, -0.06, 0.625]} s={[index % 2 ? 0.018 : 0.025, 0.1, 0.01]} c="#456276" shadow={false} />)}
        </group>
      </group>
      <mesh position={[0, -0.545, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.74, 32]} />
        <meshBasicMaterial color="#34536a" transparent opacity={0.13} depthWrite={false} />
      </mesh>
      <mesh position={[0, -0.58, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.95, 1.08, 40]} />
        <meshBasicMaterial color={selected || following ? "#2e75c8" : "#6da2d3"} transparent opacity={selected || following ? 0.92 : 0.55} depthWrite={false} />
      </mesh>
      {(selected || hovered || following) && <Billboard position={[0, 0.85, 0]}>
        <Line points={[[0.3, -0.28, 0], [0.88, 0.18, 0], [1.08, 0.18, 0]]} color="#4e88c4" lineWidth={1} />
        <group position={[1.96, 0.18, 0]}>
          <SoftPart p={[0.55, 0, 0]} s={[3.05, 0.56, 0.08]} c="#f8fbfd" shadow={false} />
          <Part p={[-0.94, 0, 0.06]} s={[0.07, 0.56, 0.03]} c="#3678c5" shadow={false} />
          <Text position={[0.6, 0, 0.07]} fontSize={0.31} color="#2d5e8d" fontWeight={800} anchorX="center" anchorY="middle">{tracked.label}</Text>
        </group>
      </Billboard>}
    </group>
  );
}

export default function WarehouseInterior({ active, selectedId, hoveredId, following, running, stage, runId, seek, clock, positionRef, onSelect, onHover, onStage, onFinish }: {
  active: boolean; selectedId: string; hoveredId: string | null; following: boolean; running: boolean; stage: number; runId: number;
  seek: { stage: number; key: number } | null;
  clock?: MutableRefObject<number>;
  positionRef: MutableRefObject<Vector3>;
  onSelect: (id: string) => void; onHover: (id: string | null) => void;
  onStage: (stage: number) => void; onFinish: () => void;
}) {
  const operation = useRef<OperationState>({ stage: 0, progress: 0, working: false });
  return (
    <group>
      {zones.map((zone, index) => <ZonePad key={zone.id} zone={zone} selected={selectedId === `zone:${zone.id}`} hovered={hoveredId === `zone:${zone.id}`}
        current={active && running && index === stage} onSelect={onSelect} onHover={onHover} />)}
      <Line points={journey.map((step) => [step.position[0], 0.56, step.position[2]])} color="#72a6d5" lineWidth={1.7} dashed dashSize={0.55} gapSize={0.36} />
      <JourneyPackage active={active} selected={selectedId === packages[0].id} hovered={hoveredId === packages[0].id} following={following} running={running} runId={runId} seek={seek} clock={clock}
        positionRef={positionRef} operation={operation}
        onSelect={onSelect} onHover={onHover} onStage={onStage} onFinish={onFinish} />
      <WarehouseStations active={active} running={running} stage={stage} operation={operation} />
    </group>
  );
}
