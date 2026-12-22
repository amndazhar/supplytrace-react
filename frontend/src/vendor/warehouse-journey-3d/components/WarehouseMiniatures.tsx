import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { MutableRefObject } from "react";
import { BoxGeometry, CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { inspectionLift, parcelHeightRatio, type OperationState } from "@/data/operations";
import type { Vec3 } from "@/data/warehouse";
import { usePlaybackClock } from "./PlaybackClock";

const box = new BoxGeometry(1, 1, 1);
const softBox = new RoundedBoxGeometry(1, 1, 1, 2, 0.055);
const cylinder = new CylinderGeometry(0.5, 0.5, 1, 8);
const sphere = new SphereGeometry(0.5, 10, 7);
const materials = new Map<string, MeshStandardMaterial>();

function material(color: string) {
  if (!materials.has(color)) materials.set(color, new MeshStandardMaterial({ color, roughness: 0.83, metalness: 0.025 }));
  return materials.get(color)!;
}

type ShapeProps = { p: Vec3; s: Vec3; c: string; shadow?: boolean; rotation?: Vec3 };

export function Part({ p, s, c, shadow = true, rotation }: ShapeProps) {
  return <mesh geometry={box} material={material(c)} position={p} scale={s} rotation={rotation} castShadow={shadow} receiveShadow dispose={null} />;
}

export function SoftPart({ p, s, c, shadow = true, rotation }: ShapeProps) {
  return <mesh geometry={softBox} material={material(c)} position={p} scale={s} rotation={rotation} castShadow={shadow} receiveShadow dispose={null} />;
}

export function RoundPart({ p, s, c, shadow = true, rotation }: ShapeProps) {
  return <mesh geometry={cylinder} material={material(c)} position={p} scale={s} rotation={rotation} castShadow={shadow} receiveShadow dispose={null} />;
}

export function Ball({ p, s, c }: Omit<ShapeProps, "rotation" | "shadow">) {
  return <mesh geometry={sphere} material={material(c)} position={p} scale={s} castShadow receiveShadow dispose={null} />;
}

export function Carton({ position, size = [0.9, 0.7, 0.72], blue = false, open = false, label = true }: {
  position: Vec3; size?: Vec3; blue?: boolean; open?: boolean; label?: boolean;
}) {
  const [w, h, d] = size;
  const cardboard = blue ? "#8eb8d5" : "#bb9469";
  const innerCardboard = blue ? "#b6d2e3" : "#d7b893";
  const wall = Math.min(0.075, w * 0.085, d * 0.085);
  return <group position={position}>
    {open ? <>
      <Part p={[0, wall / 2, 0]} s={[w, wall, d]} c={cardboard} />
      <Part p={[0, wall + 0.012, 0]} s={[w - wall * 2, 0.014, d - wall * 2]} c={innerCardboard} shadow={false} />
      <Part p={[0, h / 2, -d / 2 + wall / 2]} s={[w, h, wall]} c={cardboard} />
      <Part p={[0, h / 2, d / 2 - wall / 2]} s={[w, h, wall]} c={cardboard} />
      <Part p={[-w / 2 + wall / 2, h / 2, 0]} s={[wall, h, d - wall * 2]} c={cardboard} />
      <Part p={[w / 2 - wall / 2, h / 2, 0]} s={[wall, h, d - wall * 2]} c={cardboard} />
    </> : <SoftPart p={[0, h / 2, 0]} s={[w, h, d]} c={cardboard} />}
    {!open && <>
      <Part p={[0, h + 0.018, 0]} s={[w * 0.13, 0.025, d * 1.01]} c={blue ? "#d7e8ef" : "#e6d0ae"} shadow={false} />
      <Part p={[0, h * 0.52, d / 2 + 0.015]} s={[w * 0.065, h * 0.98, 0.018]} c={blue ? "#a8cce3" : "#d8b689"} shadow={false} />
    </>}
    {open && <>
      <Part p={[-w * 0.68, h + 0.015, 0]} s={[w * 0.39, 0.035, d * 0.94]} c={cardboard} rotation={[0, 0, 0.24]} />
      <Part p={[w * 0.68, h + 0.015, 0]} s={[w * 0.39, 0.035, d * 0.94]} c={cardboard} rotation={[0, 0, -0.24]} />
      <Part p={[0, h + 0.01, -d * 0.66]} s={[w * 0.93, 0.035, d * 0.38]} c={cardboard} rotation={[-0.24, 0, 0]} />
      <Part p={[0, h + 0.01, d * 0.66]} s={[w * 0.93, 0.035, d * 0.38]} c={cardboard} rotation={[0.24, 0, 0]} />
    </>}
    {label && <>
      <Part p={[0, h * 0.51, d / 2 + 0.027]} s={[w * 0.46, h * 0.34, 0.025]} c="#f5f7f3" shadow={false} />
      <Part p={[-w * 0.11, h * 0.55, d / 2 + 0.044]} s={[w * 0.15, 0.025, 0.009]} c="#5c7890" shadow={false} />
      <Part p={[w * 0.12, h * 0.55, d / 2 + 0.044]} s={[w * 0.09, 0.025, 0.009]} c="#5c7890" shadow={false} />
      <Part p={[-w * 0.05, h * 0.44, d / 2 + 0.044]} s={[w * 0.29, 0.022, 0.009]} c="#99aeba" shadow={false} />
      {[-0.15, -0.1, -0.045, 0.005, 0.07].map((offset, index) => (
        <Part key={index} p={[w * offset, h * 0.37, d / 2 + 0.045]} s={[index % 2 ? 0.012 : 0.02, 0.055, 0.009]} c="#536e7c" shadow={false} />
      ))}
    </>}
  </group>;
}

export function Tote({ position, color = "#4383bd", size = [0.85, 0.53, 0.65] }: {
  position: Vec3; color?: string; size?: Vec3;
}) {
  const [w, h, d] = size;
  return <group position={position}>
    <SoftPart p={[0, h / 2, 0]} s={[w, h, d]} c={color} />
    <Part p={[0, h + 0.01, 0]} s={[w * 0.88, 0.02, d * 0.84]} c="#2d628f" shadow={false} />
    <Part p={[0, h + 0.035, -d * 0.45]} s={[w, 0.09, 0.08]} c="#67a6d5" />
    <Part p={[0, h + 0.035, d * 0.45]} s={[w, 0.09, 0.08]} c="#67a6d5" />
    <Part p={[-w * 0.46, h + 0.035, 0]} s={[0.08, 0.09, d]} c="#67a6d5" />
    <Part p={[w * 0.46, h + 0.035, 0]} s={[0.08, 0.09, d]} c="#67a6d5" />
    <Part p={[0, h * 0.48, d / 2 + 0.01]} s={[w * 0.24, 0.1, 0.025]} c="#e5eff5" shadow={false} />
  </group>;
}

export function Pallet({ position, width = 2.25, depth = 1.7 }: { position: Vec3; width?: number; depth?: number }) {
  return <group position={position}>
    {[-0.33, 0, 0.33].map((offset) => <Part key={offset} p={[0, 0.19, offset * depth]} s={[width, 0.12, depth * 0.23]} c="#ae8358" />)}
    {[-0.36, 0.36].map((offset) => <Part key={offset} p={[offset * width, 0.08, 0]} s={[0.22, 0.16, depth]} c="#8d6849" />)}
  </group>;
}

export function WarehouseTrolley({ position, rotation = 0, loaded = false }: {
  position: Vec3; rotation?: number; loaded?: boolean;
}) {
  return <group position={position} rotation={[0, rotation, 0]}>
    {[-0.58, 0.58].flatMap((x) => [-0.61, 0.61].map((z) =>
      <RoundPart key={`${x}/${z}`} p={[x, 0.25, z]} s={[0.28, 0.16, 0.28]} c="#354a57" rotation={[0, 0, Math.PI / 2]} />
    ))}
    {[0.62, 1.44].map((y) => <group key={y}>
      <Part p={[0, y, 0]} s={[1.35, 0.105, 1.5]} c="#6689a1" />
      <Part p={[0, y + 0.075, 0]} s={[1.22, 0.025, 1.36]} c="#d7e4eb" shadow={false} />
    </group>)}
    {[-0.61, 0.61].flatMap((x) => [-0.7, 0.7].map((z) =>
      <Part key={`${x}/${z}`} p={[x, 0.95, z]} s={[0.09, 1.18, 0.09]} c="#567b95" />
    ))}
    <Part p={[0, 1.76, -0.76]} s={[1.5, 0.09, 0.09]} c="#4f7794" />
    <Part p={[-0.66, 1.61, -0.76]} s={[0.09, 0.38, 0.09]} c="#4f7794" />
    <Part p={[0.66, 1.61, -0.76]} s={[0.09, 0.38, 0.09]} c="#4f7794" />
    {loaded && <>
      <Tote position={[-0.23, 0.7, 0.1]} size={[0.7, 0.42, 0.58]} />
      <Carton position={[0.24, 1.52, 0.13]} size={[0.62, 0.53, 0.56]} />
    </>}
  </group>;
}

export function PalletJack({ position, rotation = 0, loaded = false }: {
  position: Vec3; rotation?: number; loaded?: boolean;
}) {
  return <group position={position} rotation={[0, rotation, 0]}>
    {[-0.43, 0.43].map((x) => <group key={x}>
      <Part p={[x, 0.23, 0.39]} s={[0.2, 0.16, 2.05]} c="#d69b45" />
      <Part p={[x, 0.32, 1.39]} s={[0.2, 0.06, 0.12]} c="#ebbf6c" />
      <RoundPart p={[x, 0.16, 1.18]} s={[0.17, 0.13, 0.17]} c="#415463" rotation={[0, 0, Math.PI / 2]} />
    </group>)}
    <Part p={[0, 0.37, -0.65]} s={[1.22, 0.25, 0.55]} c="#d69b45" />
    <RoundPart p={[0, 0.25, -0.8]} s={[0.36, 0.18, 0.36]} c="#394e5e" rotation={[0, 0, Math.PI / 2]} />
    <Part p={[0, 0.95, -0.82]} s={[0.12, 1.05, 0.12]} c="#6c7f89" rotation={[-0.27, 0, 0]} />
    <Part p={[0, 1.47, -1.02]} s={[0.84, 0.11, 0.12]} c="#536978" />
    {loaded && <>
      <Pallet position={[0, 0.35, 0.42]} width={1.5} depth={1.35} />
      <Carton position={[-0.3, 0.62, 0.22]} size={[0.7, 0.62, 0.58]} />
      <Carton position={[0.29, 0.62, 0.48]} size={[0.61, 0.54, 0.62]} blue />
    </>}
  </group>;
}

export type WorkerPose = "neutral" | "scan" | "pick" | "inspect" | "consolidate" | "pack" | "push" | "pull";

const defaultHandTargets: Record<WorkerPose, [Vec3, Vec3]> = {
  neutral: [[-0.68, 1.28, 0.06], [0.68, 1.28, 0.06]],
  scan: [[-0.45, 1.48, 0.58], [0.36, 1.59, 0.76]],
  pick: [[-0.33, 1.51, 0.67], [0.29, 1.47, 0.79]],
  inspect: [[-0.35, 1.59, 0.81], [0.3, 1.59, 0.86]],
  consolidate: [[-0.36, 1.57, 0.84], [0.35, 1.57, 0.84]],
  pack: [[-0.34, 1.57, 0.82], [0.34, 1.57, 0.82]],
  push: [[-0.48, 1.84, 0.65], [0.48, 1.84, 0.65]],
  pull: [[-0.48, 1.84, 0.65], [0.48, 1.84, 0.65]],
};

const armUp = new Vector3(0, 1, 0);
const armShoulder = new Vector3();
const armAim = new Vector3();
const armPole = new Vector3();
const armElbow = new Vector3();
const armWrist = new Vector3();
const armSpan = new Vector3();
const upperLength = 0.64;
const forearmLength = 0.63;

function positionArmSegment(mesh: Mesh | null, start: Vector3, end: Vector3, width: number) {
  if (!mesh) return;
  armSpan.subVectors(end, start);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(armUp, armSpan.normalize());
  mesh.scale.set(width, start.distanceTo(end), width);
}

function reachWithArm(side: -1 | 1, target: Vector3, upper: Mesh | null, forearm: Mesh | null, elbowJoint: Mesh | null, hand: Mesh | null) {
  armShoulder.set(side * 0.53, 2.04, 0);
  armAim.subVectors(target, armShoulder);
  const distance = MathUtils.clamp(armAim.length(), 0.04, upperLength + forearmLength - 0.015);
  armAim.normalize();
  armWrist.copy(armShoulder).addScaledVector(armAim, distance);

  const along = (upperLength * upperLength - forearmLength * forearmLength + distance * distance) / (2 * distance);
  const bend = Math.sqrt(Math.max(0, upperLength * upperLength - along * along));
  armPole.set(side * 0.2, -1, -0.12);
  armPole.addScaledVector(armAim, -armPole.dot(armAim)).normalize();
  armElbow.copy(armShoulder).addScaledVector(armAim, along).addScaledVector(armPole, bend);

  positionArmSegment(upper, armShoulder, armElbow, 0.26);
  positionArmSegment(forearm, armElbow, armWrist, 0.205);
  if (elbowJoint) elbowJoint.position.copy(armElbow);
  if (hand) hand.position.copy(armWrist);
  return armWrist;
}

export function Worker({ position, rotation = 0, pose = "neutral", skin = "#d5a47d", cap = "#edf3f5", motion = "still", active = true, focus = false, handTargets, operation, station }: {
  position: Vec3; rotation?: number; pose?: WorkerPose; skin?: string; cap?: string;
  motion?: "still" | "loop" | "walk"; active?: boolean; focus?: boolean;
  handTargets?: [Vec3, Vec3]; operation?: MutableRefObject<OperationState>; station?: number;
}) {
  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const leftUpper = useRef<Mesh>(null);
  const leftForearm = useRef<Mesh>(null);
  const leftElbow = useRef<Mesh>(null);
  const leftHand = useRef<Mesh>(null);
  const rightUpper = useRef<Mesh>(null);
  const rightForearm = useRef<Mesh>(null);
  const rightElbow = useRef<Mesh>(null);
  const rightHand = useRef<Mesh>(null);
  const scanner = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftTarget = useRef(new Vector3());
  const rightTarget = useRef(new Vector3());
  const playbackClock = usePlaybackClock();
  const work = pose === "scan" || pose === "inspect" || pose === "consolidate" || pose === "pack" || pose === "pick";

  useFrame(() => {
    const { elapsed: t, delta } = playbackClock.current;
    const walking = active && motion === "walk";
    const operationState = operation?.current;
    const taskHeld = active && operationState?.stage === station;
    const working = active && (operationState ? operationState.working && taskHeld : focus);
    const progress = MathUtils.clamp(operationState?.progress ?? 0, 0, 1);
    const taskPulse = working ? Math.sin(progress * Math.PI * 2) * Math.sin(progress * Math.PI) : 0;
    const targets = handTargets ?? defaultHandTargets[pose];
    leftTarget.current.set(...targets[0]);
    rightTarget.current.set(...targets[1]);

    if (pose === "inspect" && taskHeld) {
      const lift = Math.sin(MathUtils.smoothstep(progress, 0.22, 0.94) * Math.PI) * inspectionLift * parcelHeightRatio;
      leftTarget.current.y += lift;
      rightTarget.current.y += lift;
    } else if (pose === "scan") {
      rightTarget.current.z += taskPulse * 0.06;
    } else if (pose === "pack") {
      const returnToRest = taskHeld ? 1 - MathUtils.smoothstep(progress, 0.88, 1) : 0;
      const close = MathUtils.smoothstep(progress, 0.16, 0.56) * returnToRest;
      const tape = MathUtils.smoothstep(progress, 0.56, 0.78) * returnToRest;
      leftTarget.current.x += close * 0.1;
      rightTarget.current.x -= close * 0.1;
      leftTarget.current.y -= close * 0.04;
      rightTarget.current.y -= close * 0.04;
      rightTarget.current.z += tape * 0.08;
    } else if (pose === "consolidate" || pose === "pick") {
      leftTarget.current.x += taskPulse * 0.04;
      rightTarget.current.x -= taskPulse * 0.04;
      rightTarget.current.y -= Math.abs(taskPulse) * 0.035;
    }
    if (walking && pose !== "push" && pose !== "pull") {
      const stride = Math.sin(t * 3.1) * 0.09;
      leftTarget.current.z += stride;
      rightTarget.current.z -= stride;
    }

    if (root.current) root.current.position.y = position[1] + (walking ? Math.sin(t * 3.1) * 0.025 : 0);
    if (head.current) head.current.rotation.x = MathUtils.damp(head.current.rotation.x, work ? 0.11 : 0, 5, delta);
    reachWithArm(-1, leftTarget.current, leftUpper.current, leftForearm.current, leftElbow.current, leftHand.current);
    const wrist = reachWithArm(1, rightTarget.current, rightUpper.current, rightForearm.current, rightElbow.current, rightHand.current);
    if (scanner.current) scanner.current.position.copy(wrist);
    if (leftLeg.current) leftLeg.current.rotation.x = walking ? Math.sin(t * 3.1) * 0.25 : 0;
    if (rightLeg.current) rightLeg.current.rotation.x = walking ? -Math.sin(t * 3.1) * 0.25 : 0;
  });

  return <group ref={root} position={position} rotation={[0, rotation, 0]}>
    <group ref={leftLeg} position={[-0.22, 1.1, 0]}>
      <RoundPart p={[0, -0.44, 0]} s={[0.29, 0.87, 0.29]} c="#486071" />
      <SoftPart p={[0, -0.91, 0.12]} s={[0.39, 0.18, 0.52]} c="#354b57" />
      <Part p={[0, -0.99, 0.14]} s={[0.41, 0.045, 0.55]} c="#263946" />
    </group>
    <group ref={rightLeg} position={[0.22, 1.1, 0]}>
      <RoundPart p={[0, -0.44, 0]} s={[0.29, 0.87, 0.29]} c="#486071" />
      <SoftPart p={[0, -0.91, 0.12]} s={[0.39, 0.18, 0.52]} c="#354b57" />
      <Part p={[0, -0.99, 0.14]} s={[0.41, 0.045, 0.55]} c="#263946" />
    </group>
    <SoftPart p={[0, 1.62, 0]} s={[0.86, 1.02, 0.49]} c="#e4e9e7" />
    <SoftPart p={[0, 1.66, 0.29]} s={[0.74, 0.82, 0.065]} c="#3d7fbb" />
    <Part p={[-0.28, 1.83, 0.34]} s={[0.105, 0.43, 0.072]} c="#a9d3e8" shadow={false} />
    <Part p={[0.28, 1.83, 0.34]} s={[0.105, 0.43, 0.072]} c="#a9d3e8" shadow={false} />
    <Part p={[0, 1.34, 0.34]} s={[0.74, 0.085, 0.07]} c="#a9d3e8" shadow={false} />
    <Part p={[0, 1.18, 0]} s={[0.82, 0.13, 0.52]} c="#3b576b" />
    <Part p={[0.16, 1.88, 0.345]} s={[0.25, 0.18, 0.025]} c="#eaf5f4" shadow={false} />
    <Part p={[0.16, 1.91, 0.364]} s={[0.15, 0.035, 0.008]} c="#6b9abd" shadow={false} />
    <group ref={head} position={[0, 2.15, 0]}>
      <Part p={[0, 0, 0]} s={[0.22, 0.16, 0.22]} c={skin} />
      <Ball p={[0, 0.23, 0.025]} s={[0.57, 0.62, 0.51]} c={skin} />
      <Ball p={[-0.22, 0.24, 0.02]} s={[0.09, 0.13, 0.09]} c={skin} />
      <Ball p={[0.22, 0.24, 0.02]} s={[0.09, 0.13, 0.09]} c={skin} />
      <Ball p={[-0.12, 0.26, 0.271]} s={[0.035, 0.038, 0.025]} c="#3d4c52" />
      <Ball p={[0.12, 0.26, 0.271]} s={[0.035, 0.038, 0.025]} c="#3d4c52" />
      <RoundPart p={[0, 0.54, 0.005]} s={[0.62, 0.15, 0.58]} c={cap} />
      <RoundPart p={[0, 0.585, 0.005]} s={[0.625, 0.04, 0.585]} c={cap === "#377bb4" ? "#245b8f" : "#cbdde5"} />
      <Part p={[0, 0.5, 0.35]} s={[0.64, 0.07, 0.28]} c={cap} />
    </group>
    <Ball p={[-0.53, 2.04, 0]} s={[0.28, 0.28, 0.28]} c="#e4e9e7" />
    <Ball p={[0.53, 2.04, 0]} s={[0.28, 0.28, 0.28]} c="#e4e9e7" />
    <mesh ref={leftUpper} geometry={cylinder} material={material("#e4e9e7")} castShadow receiveShadow dispose={null} />
    <mesh ref={leftForearm} geometry={cylinder} material={material("#e4e9e7")} castShadow receiveShadow dispose={null} />
    <mesh ref={leftElbow} geometry={sphere} material={material("#e4e9e7")} scale={[0.22, 0.22, 0.22]} castShadow receiveShadow dispose={null} />
    <mesh ref={leftHand} geometry={sphere} material={material(skin)} scale={[0.2, 0.22, 0.2]} castShadow receiveShadow dispose={null} />
    <mesh ref={rightUpper} geometry={cylinder} material={material("#e4e9e7")} castShadow receiveShadow dispose={null} />
    <mesh ref={rightForearm} geometry={cylinder} material={material("#e4e9e7")} castShadow receiveShadow dispose={null} />
    <mesh ref={rightElbow} geometry={sphere} material={material("#e4e9e7")} scale={[0.22, 0.22, 0.22]} castShadow receiveShadow dispose={null} />
    <mesh ref={rightHand} geometry={sphere} material={material(skin)} scale={[0.2, 0.22, 0.2]} castShadow receiveShadow dispose={null} />
    {pose === "scan" && <group ref={scanner}>
      <Part p={[0, -0.065, 0.12]} s={[0.18, 0.24, 0.32]} c="#314f64" />
      <Part p={[0, 0.015, 0.28]} s={[0.14, 0.075, 0.025]} c="#9ed7ea" shadow={false} />
    </group>}
  </group>;
}

export function ReceivingJackTeam({ active }: { active: boolean }) {
  const group = useRef<Group>(null);
  const playbackClock = usePlaybackClock();
  useFrame(() => {
    if (!group.current || !active) return;
    const progress = (Math.sin(playbackClock.current.elapsed * 0.27) + 1) * 0.5;
    group.current.position.x = MathUtils.lerp(-27.2, -21.9, progress);
  });
  return <group ref={group} position={[-27.2, 0, -8.1]} rotation={[0, Math.PI / 2, 0]}>
    <Worker position={[0, 0.42, -0.88]} pose="pull" skin="#bd8e6d" cap="#c6e1ef" motion="walk" active={active}
      handTargets={[[ -0.34, 1.53, 0.71 ], [ 0.34, 1.53, 0.71 ]]} />
    <PalletJack position={[0, 0.48, 0.85]} loaded />
  </group>;
}

export function ReceivingTrolleyTeam({ active }: { active: boolean }) {
  const group = useRef<Group>(null);
  const playbackClock = usePlaybackClock();
  useFrame(() => {
    if (!group.current || !active) return;
    group.current.position.x = -20.8 + (Math.sin(playbackClock.current.elapsed * 0.19 + 0.6) + 1) * 0.7;
  });
  return <group ref={group} position={[-20.8, 0, -9.8]} rotation={[0, Math.PI / 2, 0]}>
    <Worker position={[0, 0.42, -0.73]} pose="push" skin="#9b6f58" cap="#377bb4" motion="walk" active={active}
      handTargets={[[ -0.48, 1.84, 0.71 ], [ 0.48, 1.84, 0.71 ]]} />
    <WarehouseTrolley position={[0, 0.5, 0.74]} loaded />
  </group>;
}
