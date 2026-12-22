import Text from "./SceneText";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type MutableRefObject } from "react";
import { Group, MathUtils } from "three";
import type { Vec3 } from "@/data/warehouse";
import type { OperationState } from "@/data/operations";
import {
  Ball, Carton, Pallet, PalletJack, Part, ReceivingJackTeam, ReceivingTrolleyTeam, RoundPart, Tote,
  WarehouseTrolley, Worker, SoftPart,
} from "./WarehouseMiniatures";

function WorkTable({ x, z, width = 3.7 }: { x: number; z: number; width?: number }) {
  return <group>
    <Part p={[x, 1.26, z]} s={[width, 0.16, 1.78]} c="#d8e3e9" />
    <Part p={[x, 1.36, z]} s={[width - 0.08, 0.035, 1.68]} c="#f1f4f2" shadow={false} />
    {[-width / 2 + 0.18, width / 2 - 0.18].flatMap((px) => [-0.68, 0.68].map((pz) =>
      <Part key={`${px}/${pz}`} p={[x + px, 0.86, z + pz]} s={[0.13, 0.74, 0.13]} c="#66839a" />
    ))}
    <Part p={[x, 0.65, z - 0.67]} s={[width - 0.4, 0.09, 0.07]} c="#83a0b3" />
  </group>;
}

function StationTerminal({ position, small = false }: { position: Vec3; small?: boolean }) {
  return <group position={position}>
    <Part p={[0, 0.12, 0]} s={[small ? 0.52 : 0.68, 0.06, 0.42]} c="#758f9d" />
    <Part p={[0, 0.43, -0.14]} s={[0.12, 0.55, 0.12]} c="#657e8e" />
    <Part p={[0, 0.69, -0.12]} s={[small ? 0.65 : 0.82, 0.51, 0.09]} c="#435e70" rotation={[-0.12, 0, 0]} />
    <Part p={[0, 0.69, -0.06]} s={[small ? 0.54 : 0.7, 0.39, 0.016]} c="#c5e4f2" rotation={[-0.12, 0, 0]} shadow={false} />
    <Part p={[-0.17, 0.74, -0.042]} s={[0.2, 0.045, 0.01]} c="#5d99bf" shadow={false} />
  </group>;
}

function BarcodeScanner({ position }: { position: Vec3 }) {
  return <group position={position}>
    <Part p={[0, 0.13, 0]} s={[0.12, 0.25, 0.14]} c="#4c6574" rotation={[0.18, 0, 0]} />
    <Part p={[0, 0.31, 0.06]} s={[0.28, 0.14, 0.24]} c="#2c4c60" />
    <Part p={[0, 0.34, 0.19]} s={[0.22, 0.07, 0.025]} c="#8cc4dd" shadow={false} />
  </group>;
}

function WasteBin({ position, blue = false }: { position: Vec3; blue?: boolean }) {
  return <group position={position}>
    <Part p={[0, 0.42, 0]} s={[0.56, 0.78, 0.5]} c={blue ? "#4c88bd" : "#7c9a91"} />
    <Part p={[0, 0.82, 0]} s={[0.62, 0.06, 0.56]} c={blue ? "#2e6596" : "#58786f"} />
    <Part p={[0, 0.54, 0.263]} s={[0.24, 0.2, 0.02]} c="#e7f0ec" shadow={false} />
  </group>;
}

function StorageRack({ x, z, index, label }: { x: number; z: number; index: number; label: string }) {
  const stock = useMemo(() => [0, 1, 2].flatMap((row) => [-1, 0, 1].map((slot) => {
    const seed = (index * 7 + row * 5 + (slot + 1) * 3) % 9;
    return { row, slot, seed };
  })), [index]);
  return <group position={[x, 0, z]}>
    {[-1.59, 1.59].flatMap((px) => [-0.67, 0.67].map((pz) =>
      <Part key={`${px}/${pz}`} p={[px, 2.08, pz]} s={[0.14, 3.2, 0.14]} c="#647e91" />
    ))}
    {[1.12, 2.13, 3.14].map((y) => <group key={y}>
      <Part p={[0, y, 0]} s={[3.43, 0.1, 1.5]} c="#7597ad" />
      <Part p={[0, y + 0.062, 0]} s={[3.37, 0.027, 1.41]} c="#c4d2d8" shadow={false} />
      <Part p={[0, y, 0.77]} s={[3.51, 0.17, 0.07]} c="#50789a" />
    </group>)}
    {stock.map(({ row, slot, seed }) => {
      const px = slot * 1.04;
      const py = 1.2 + row * 1.01;
      if (seed <= 2 || (index === 5 && row === 1 && slot === 0)) return null;
      if (seed === 3 || seed === 7) return <Tote key={`${row}/${slot}`} position={[px, py, 0]} size={[0.75, 0.47, 0.65]} color={seed === 3 ? "#4381b9" : "#6c98ac"} />;
      return <Carton key={`${row}/${slot}`} position={[px, py, 0]} size={[0.64 + (seed % 3) * 0.11, 0.45 + (seed % 2) * 0.18, 0.65]} label={seed % 2 === 0} />;
    })}
    <Part p={[0, 3.64, 0.79]} s={[1.36, 0.35, 0.055]} c="#f3f8f8" shadow={false} />
    <Text position={[0, 3.64, 0.83]} fontSize={0.23} color="#3b6b92" fontWeight={800} anchorX="center" anchorY="middle">{label}</Text>
  </group>;
}

function ReceivingStation({ stage }: { stage: number }) {
  return <group>
    <WorkTable x={-25.35} z={-11.5} width={3.55} />
    <StationTerminal position={[-26.35, 1.38, -11.66]} small />
    <BarcodeScanner position={[-24.95, 1.38, -11.35]} />
    {stage > 0 && <Carton position={[-24.7, 1.38, -11.5]} size={[1.35, 1.1, 1.18]} />}
    <Pallet position={[-21.3, 0.5, -12.5]} width={2.6} depth={2.2} />
    <Carton position={[-21.85, 0.81, -12.7]} size={[0.94, 0.71, 0.77]} />
    <Carton position={[-20.76, 0.81, -12.75]} size={[0.79, 0.59, 0.73]} blue />
    <Carton position={[-21.3, 0.81, -11.73]} size={[0.73, 0.43, 0.63]} />
    <Carton position={[-19.15, 0.52, -12.2]} size={[0.67, 0.56, 0.62]} />
    <Carton position={[-18.8, 0.52, -13.2]} size={[0.78, 0.49, 0.64]} />
    <PalletJack position={[-27, 0.5, -13.1]} rotation={Math.PI / 4} />
    <Part p={[-22.7, 0.54, -6.65]} s={[8.2, 0.025, 0.1]} c="#dfb75b" shadow={false} />
    <Part p={[-22.7, 0.54, -14.25]} s={[8.2, 0.025, 0.1]} c="#dfb75b" shadow={false} />
  </group>;
}

function StorageStation() {
  return <group>
    {[-19, -15, -11, -7].flatMap((x, ix) => [-24, -20].map((z, iz) =>
      <StorageRack key={`${x}/${z}`} x={x} z={z} index={ix * 2 + iz} label={`${ix === 3 ? "B-01" : `A-0${ix + 1}`}-0${iz + 1}`} />
    ))}
    <WarehouseTrolley position={[-15.9, 0.5, -17.35]} rotation={Math.PI / 2} loaded />
    <WarehouseTrolley position={[-13, 0.5, -17.4]} />
    <Tote position={[-8.3, 0.5, -17.1]} />
    <Part p={[-11.15, 0.53, -17.12]} s={[1.25, 0.025, 0.08]} c="#6fa2c7" shadow={false} />
    <Text position={[-11.15, 0.56, -16.65]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.32} color="#5d89a9" fontWeight={700}>PICK</Text>
    <Part p={[-5.95, 0.54, -23.1]} s={[0.08, 0.025, 5.8]} c="#e1bc69" shadow={false} />
  </group>;
}

function InspectionStation({ active, stage }: { active: boolean; stage: number }) {
  return <group>
    <WorkTable x={-1.3} z={-11.12} width={4.8} />
    <Part p={[-1.3, 1.4, -11.05]} s={[3.1, 0.025, 1.25]} c="#dbece2" shadow={false} />
    <Carton position={[-1.52, 1.43, -11.13]} size={[0.75, 0.43, 0.66]} open />
    {stage !== 2 && <group position={[-0.15, 2.052, -11.12]}>
      <SoftPart p={[0, 0, 0]} s={[0.53, 0.25, 0.42]} c="#739db7" />
      <Part p={[0, 0.13, 0]} s={[0.32, 0.018, 0.25]} c="#deebf0" shadow={false} />
    </group>}
    <StationTerminal position={[-2.65, 1.4, -11.54]} small />
    <BarcodeScanner position={[-1.7, 1.4, -10.58]} />
    <Part p={[0.29, 1.54, -11.7]} s={[0.13, 0.34, 0.13]} c="#7d9cad" />
    <Part p={[0.29, 1.76, -11.7]} s={[0.72, 0.07, 0.45]} c="#dceaf0" />
    <Part p={[0.29, 1.73, -11.7]} s={[0.58, 0.02, 0.3]} c={active ? "#f8eecb" : "#d3e1e8"} shadow={false} />
    <Part p={[0.75, 0.9, -12.45]} s={[0.09, 0.8, 0.09]} c="#68899b" />
    <Part p={[0.75, 1.32, -12.45]} s={[0.64, 0.08, 0.28]} c="#68899b" />
    <Part p={[0.75, 1.38, -12.39]} s={[0.28, 0.07, 0.2]} c="#324f62" />
    <Part p={[-2.2, 1.45, -10.51]} s={[0.46, 0.07, 0.31]} c="#ebd9bc" />
    <Tote position={[1.72, 0.5, -11.55]} size={[0.71, 0.46, 0.58]} color="#7ea7b6" />
    <WasteBin position={[2.42, 0.5, -13.25]} blue />
    <Part p={[-1.33, 0.54, -14.32]} s={[6.8, 0.025, 0.08]} c="#e0b963" shadow={false} />
  </group>;
}

function ConsolidationItem({ index, operation }: { index: number; operation: MutableRefObject<OperationState> }) {
  const item = useRef<Group>(null);
  const source: Vec3 = [6 + index * 0.97, 2.04, -21.55];
  useFrame(() => {
    if (!item.current) return;
    const state = operation.current;
    const amount = state.stage < 3 ? 0 : state.stage > 3 ? 1 : MathUtils.smoothstep(state.progress, 0.12 + index * 0.2, 0.36 + index * 0.2);
    item.current.visible = amount < 0.96;
    item.current.position.set(
      MathUtils.lerp(source[0], 9.45, amount),
      MathUtils.lerp(source[1], 2.1, amount) + Math.sin(amount * Math.PI) * 0.72,
      MathUtils.lerp(source[2], -21.2, amount),
    );
  });
  return <group ref={item} position={source}>
    <Part p={[0, 0, 0]} s={[0.36, 0.22, 0.31]} c={index === 1 ? "#87a9bd" : "#dfd3bd"} />
    <Part p={[0, 0.12, 0]} s={[0.2, 0.018, 0.17]} c="#f1f4ef" shadow={false} />
  </group>;
}

function ConsolidationStation({ stage, operation }: { stage: number; operation: MutableRefObject<OperationState> }) {
  return <group>
    <WorkTable x={8.3} z={-21.2} width={6.1} />
    {stage !== 3 && <Carton position={[9.45, 1.38, -21.2]} size={[1.24, 0.9, 1.04]} open />}
    {[0, 1, 2].map((index) => <Carton key={index} position={[6 + index * 0.97, 1.4, -21.75]} size={[0.7, 0.49, 0.56]} blue={index === 1} open />)}
    {[[6, "A"], [6.97, "B"], [7.94, "C"]].map(([x, letter]) =>
      <Text key={letter} position={[Number(x), 1.42, -20.67]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.21} color="#3e7096" fontWeight={800} anchorX="center">PKG-{letter}</Text>
    )}
    {[0, 1, 2].map((index) => <ConsolidationItem key={index} index={index} operation={operation} />)}
    <Carton position={[10.65, 1.4, -21.35]} size={[0.83, 0.6, 0.7]} open={stage < 4} />
    <Part p={[5.95, 1.44, -20.54]} s={[0.47, 0.045, 0.38]} c="#ead9be" shadow={false} />
    <Part p={[9.25, 1.44, -20.55]} s={[0.4, 0.055, 0.28]} c="#f4f6f2" shadow={false} />
    <BarcodeScanner position={[9.9, 1.41, -20.62]} />
    <Pallet position={[8.4, 0.5, -17.5]} width={2.45} depth={1.85} />
    <Carton position={[8.4, 0.8, -17.5]} size={[1.54, 1.1, 1.2]} blue />
    <Part p={[8.4, 0.53, -15.25]} s={[7.8, 0.025, 0.085]} c="#d8b762" shadow={false} />
  </group>;
}

function PackingStation({ stage }: { stage: number }) {
  return <group>
    <WorkTable x={12.6} z={-11.28} width={4.75} />
    {stage !== 4 && <Carton position={[12.65, 1.38, -11.28]} size={[1.22, 1.03, 1.08]} open={stage < 5} />}
    <Carton position={[10.95, 1.4, -11.25]} size={[0.78, 0.55, 0.73]} open={stage < 5} />
    <Part p={[10.95, 2.02, -11.22]} s={[0.38, 0.12, 0.28]} c="#6d9fb9" />
    <Part p={[14.1, 1.43, -10.67]} s={[0.62, 0.12, 0.48]} c="#849eae" />
    <Part p={[14.1, 1.5, -10.67]} s={[0.5, 0.025, 0.3]} c="#edf2f1" shadow={false} />
    <Part p={[14.25, 1.69, -11.85]} s={[0.65, 0.48, 0.62]} c="#6c879b" />
    <Part p={[14.25, 1.96, -11.6]} s={[0.54, 0.045, 0.31]} c="#f1f5f3" shadow={false} />
    <Part p={[14.25, 2.04, -11.61]} s={[0.43, 0.035, 0.21]} c="#a5c2d6" shadow={false} />
    <StationTerminal position={[14.5, 1.4, -10.6]} small />
    <RoundPart p={[11.7, 1.56, -11.8]} s={[0.37, 0.12, 0.37]} c="#dba258" />
    <RoundPart p={[11.7, 1.64, -11.8]} s={[0.18, 0.04, 0.18]} c="#f4e7cb" />
    <Part p={[11.38, 1.45, -10.42]} s={[0.45, 0.09, 0.35]} c="#e9dcc1" shadow={false} />
    <Carton position={[16.5, 0.5, -12.6]} size={[0.78, 0.65, 0.68]} />
    <Carton position={[17.25, 0.5, -12.9]} size={[0.62, 0.5, 0.54]} blue />
    <WarehouseTrolley position={[16.8, 0.5, -8.56]} loaded />
    <WasteBin position={[17.55, 0.5, -13.75]} />
    <Part p={[13.05, 0.54, -14.28]} s={[7.9, 0.025, 0.08]} c="#ddb35f" shadow={false} />
  </group>;
}

function OutboundStation() {
  return <group>
    <Pallet position={[24.25, 0.5, -11.7]} width={2.6} depth={2.05} />
    <Carton position={[23.6, 0.82, -11.86]} size={[1.1, 0.72, 0.82]} blue />
    <Carton position={[24.8, 0.82, -11.86]} size={[0.92, 0.68, 0.9]} />
    <Carton position={[24.2, 0.82, -10.98]} size={[1.15, 0.79, 0.8]} />
    <Carton position={[26.2, 0.5, -12.4]} size={[0.65, 0.55, 0.6]} blue />
    <WarehouseTrolley position={[22.3, 0.5, -8.45]} />
    <Part p={[21.3, 0.57, -5.57]} s={[0.15, 0.09, 2.3]} c="#e3b765" shadow={false} />
    <Part p={[27.35, 0.57, -5.57]} s={[0.15, 0.09, 2.3]} c="#e3b765" shadow={false} />
    <Part p={[24.3, 0.57, -4.73]} s={[6.2, 0.09, 0.16]} c="#e3b765" shadow={false} />
    <Part p={[27.1, 1.25, -6.25]} s={[0.23, 1.5, 0.23]} c="#edc164" />
    <Part p={[21.45, 1.25, -6.25]} s={[0.23, 1.5, 0.23]} c="#edc164" />
    <Part p={[24.28, 0.55, -14.24]} s={[6.5, 0.025, 0.08]} c="#d9b561" shadow={false} />
  </group>;
}

function SafetyDetails() {
  return <group>
    <RoundPart p={[-28.65, 0.94, -13.65]} s={[0.3, 0.65, 0.3]} c="#c9564d" />
    <Part p={[-28.65, 1.3, -13.65]} s={[0.19, 0.07, 0.13]} c="#d6e2e3" />
    <Part p={[-28.65, 1.1, -13.4]} s={[0.14, 0.14, 0.025]} c="#f2f4ef" shadow={false} />
    <RoundPart p={[-28.65, 1.42, -13.65]} s={[0.1, 0.11, 0.1]} c="#555f63" />
    <Part p={[-28.6, 0.52, -14.4]} s={[1.1, 0.02, 0.08]} c="#d9ad55" shadow={false} />
    <Part p={[3.7, 0.53, -14.2]} s={[0.1, 0.02, 1.7]} c="#d9ad55" shadow={false} />
    <Part p={[4.95, 0.53, -14.2]} s={[0.1, 0.02, 1.7]} c="#d9ad55" shadow={false} />
    <Ball p={[3.85, 0.72, -13.7]} s={[0.17, 0.17, 0.17]} c="#e8bc65" />
  </group>;
}

export default function WarehouseStations({ active, running, stage, operation }: { active: boolean; running: boolean; stage: number; operation: MutableRefObject<OperationState> }) {
  const focus = active && running ? stage : -1;
  return <group>
    <ReceivingStation stage={stage} />
    <StorageStation />
    <InspectionStation active={focus === 2} stage={stage} />
    <ConsolidationStation stage={stage} operation={operation} />
    <PackingStation stage={stage} />
    <OutboundStation />
    <SafetyDetails />

    <ReceivingJackTeam active={active} />
    <ReceivingTrolleyTeam active={active} />
    <Worker position={[-24.7, 0.42, -12.72]} pose="scan" skin="#d6a37b" cap="#e8f0f4" handTargets={[[-0.6, 1.78, 0.68], [0.24, 1.86, 0.76]]} operation={operation} station={0} focus={focus === 0} active={active} />
    <Worker position={[-11, 0.42, -18.9]} rotation={Math.PI} pose="pick" skin="#bd916f" cap="#e8f0f4" handTargets={[[-0.45, 2.13, 0.51], [0.45, 2.13, 0.51]]} operation={operation} station={1} focus={focus === 1} active={active} />
    <Worker position={[-17.37, 0.42, -17.35]} rotation={Math.PI / 2} pose="push" skin="#d4a883" cap="#377bb4" active={active} />
    <Worker position={[-0.15, 0.42, -12.34]} pose="inspect" skin="#ae7e60" cap="#e8f0f4" handTargets={[[-0.26, 1.632, 0.99], [0.26, 1.632, 0.99]]} operation={operation} station={2} motion="loop" focus={focus === 2} active={active} />
    <Worker position={[9.45, 0.42, -22.42]} pose="consolidate" skin="#c99a75" cap="#377bb4" handTargets={[[-0.62, 1.96, 0.65], [0.6, 2.02, 0.72]]} operation={operation} station={3} focus={focus === 3} active={active} />
    <Worker position={[12.65, 0.42, -12.52]} pose="pack" skin="#ad8068" cap="#e8f0f4" handTargets={[[-0.5, 2.02, 0.7], [0.5, 2.02, 0.7]]} operation={operation} station={4} motion="loop" focus={focus === 4} active={active} />
    <Worker position={[22.3, 0.42, -9.92]} pose="push" skin="#d3a27d" cap="#377bb4" focus={focus === 5} active={active} />
  </group>;
}
