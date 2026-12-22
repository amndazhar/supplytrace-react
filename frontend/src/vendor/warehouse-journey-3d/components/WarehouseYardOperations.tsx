import { useFrame } from "@react-three/fiber";
import { useRef, useState, type MutableRefObject } from "react";
import { Group, Vector3 } from "three";
import { forkliftStartZ, loadBaseY, loadOffsetZ, sampleLoadingCycle, sampleUnloadingCycle } from "@/data/yardOperations";
import { sampleBayOperation } from "@/data/yardTraffic";
import VehicleForklift from "./VehicleForklift";
import WarehouseVehicleSelection from "./WarehouseVehicleSelection";
import { getVehicleActivity } from "@/data/vehicleActivity";
import { Carton, Part, RoundPart, Worker } from "./WarehouseMiniatures";

export function YardPalletLoad() {
  return <group>
    {[-0.68, 0.68].map((x) => <Part key={x} p={[x, 0.07, 0]} s={[0.22, 0.14, 1.25]} c="#8d6849" />)}
    {[-0.4, 0, 0.4].map((z) => <Part key={z} p={[0, 0.19, z]} s={[1.8, 0.1, 0.38]} c="#b1895f" />)}
    {[0, 1].flatMap((layer) => [-0.43, 0.43].flatMap((x) => [-0.31, 0.31].map((z) =>
      <Carton key={`${layer}/${x}/${z}`} position={[x, 0.24 + layer * 0.61, z]} size={[0.81, 0.59, 0.58]} />
    )))}
  </group>;
}

export function LoadingForklift({ elapsed, hovered, selected, positions }: {
  elapsed: MutableRefObject<number>; hovered: boolean; selected: boolean;
  positions: MutableRefObject<Record<string, Vector3>>;
}) {
  const forklift = useRef<Group>(null);
  const carried = useRef<Group>(null);
  const source = useRef<Group>(null);
  const lift = useRef(0);
  const [status, setStatus] = useState("Picking up pallet");
  useFrame(() => {
    const operation = sampleBayOperation(elapsed.current);
    const state = operation.loadingTime === null
      ? { x: 20, z: forkliftStartZ, rotation: Math.PI, lift: 0, carrying: false, sourceVisible: true }
      : sampleLoadingCycle(operation.loadingTime);
    lift.current = state.lift;
    if (forklift.current) { forklift.current.position.set(state.x, 0, state.z); forklift.current.rotation.y = state.rotation; }
    positions.current["FL-03"].set(state.x, 0, state.z);
    if (carried.current) {
      carried.current.position.y = loadBaseY + state.lift;
      carried.current.visible = state.carrying;
    }
    if (source.current) source.current.visible = state.sourceVisible;
    const nextStatus = getVehicleActivity("FL-03", elapsed.current)?.status ?? "Working";
    if (nextStatus !== status) setStatus(nextStatus);
  }, -1);
  return <group>
    <group ref={forklift} position={[20, 0, forkliftStartZ]} rotation={[0, Math.PI, 0]}>
      <VehicleForklift hovered={hovered} liftRef={lift} driver />
      <group ref={carried} position={[0, loadBaseY, -loadOffsetZ]} visible={false}><YardPalletLoad /></group>
      <group position={[0, 0, -0.8]}><WarehouseVehicleSelection id="FL-03" type="forklift" selected={selected} hovered={hovered} status={status} /></group>
    </group>
    <group ref={source} position={[20, loadBaseY, forkliftStartZ + loadOffsetZ]} rotation={[0, Math.PI, 0]}><YardPalletLoad /></group>
  </group>;
}

export function ReceivingUnload({ elapsed, active }: { elapsed: MutableRefObject<number>; active: boolean }) {
  const worker = useRef<Group>(null);
  const carried = useRef<Group>(null);
  const deposited = useRef<Group>(null);
  const [pose, setPose] = useState({ walking: false, handling: true });
  useFrame(() => {
    const state = sampleUnloadingCycle(elapsed.current);
    if (state.walking !== pose.walking || state.handling !== pose.handling) setPose({ walking: state.walking, handling: state.handling });
    if (worker.current) { worker.current.position.z = state.z; worker.current.rotation.y = state.rotation; }
    if (carried.current) carried.current.visible = state.carrying;
    if (deposited.current) deposited.current.visible = state.deposited;
  });
  return <group>
    <group ref={worker} position={[-20, 0.025, 4.4]}>
      <group scale={0.82}>
        <Worker position={[0, 0, 0]} pose={pose.handling ? "pick" : "neutral"} motion={pose.walking ? "walk" : "still"} active={active} cap="#377bb4"
          handTargets={pose.handling ? [[ -0.37, 1.45, 0.72 ], [ 0.37, 1.45, 0.72 ]] : undefined} />
        <group ref={carried} visible={false}><Carton position={[0, 1.2, 0.72]} size={[0.78, 0.59, 0.65]} /></group>
      </group>
    </group>
    <group position={[-20, 0.025, -2.95]}>
      {[-0.72, 0.72].flatMap((x) => [-0.55, 0.55].map((z) => <RoundPart key={`${x}/${z}`} p={[x, 0.14, z]} s={[0.25, 0.15, 0.25]} c="#354a57" rotation={[0, 0, Math.PI / 2]} />))}
      {[-0.75, 0.75].map((x) => <Part key={x} p={[x, 0.57, 0]} s={[0.08, 0.79, 1.22]} c="#62879f" />)}
      <Part p={[0, 0.93, 0]} s={[1.8, 0.11, 1.4]} c="#cbdce5" />
      <Part p={[0, 1.25, -0.68]} s={[1.85, 0.08, 0.08]} c="#527b95" />
      {[-0.84, 0.84].map((x) => <Part key={x} p={[x, 1.1, -0.68]} s={[0.08, 0.3, 0.08]} c="#527b95" />)}
      <Carton position={[-0.56, 0.985, -0.33]} size={[0.61, 0.46, 0.57]} blue />
      <group ref={deposited} visible={false}><Carton position={[0, 0.985, 0.26]} size={[0.64, 0.484, 0.53]} /></group>
    </group>
  </group>;
}
