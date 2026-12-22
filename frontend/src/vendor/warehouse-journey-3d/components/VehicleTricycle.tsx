import Text from "./SceneText";
import { CircleGeometry } from "three";
import { BRAND_WORDMARK, brandFontSize } from "@/config/demo";
import { VehicleCylinder, VehiclePart, VehicleTorus, VehicleWheel } from "./VehicleParts";
import { MiniVehicleDriver } from "./VehicleForklift";

const contact = new CircleGeometry(1, 24);

/** A compact electric courier tricycle. Its cargo opening faces local -z. */
export default function VehicleTricycle({ hovered = false, openRear = true, driver = false, showCargo = false }: {
  hovered?: boolean; openRear?: boolean; driver?: boolean; showCargo?: boolean;
}) {
  const blue = hovered ? "#5599ce" : "#3d83bd";
  const navy = "#365767";
  const white = hovered ? "#ffffff" : "#edf3f5";
  return <group>
    <mesh geometry={contact} position={[0, 0.025, -0.1]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.16, 2.59, 1]}>
      <meshBasicMaterial color="#375363" transparent opacity={0.09} depthWrite={false} />
    </mesh>

    {/* Three wheels: the two rear wheels carry the box, one front wheel steers. */}
    <VehicleCylinder p={[0, 0.48, -1.67]} s={[0.12, 2.03, 0.12]} c="#536a77" rotation={[0, 0, Math.PI / 2]} />
    {([-1, 1] as const).map((side) => <group key={side}>
      <VehicleWheel position={[side * 1.035, 0.485, -1.67]} radius={0.47} width={0.265} side={side} />
      <VehicleTorus position={[side * 1.07, 0.485, -1.67]} radius={0.575} tube={0.047} c={blue} rotation={[0, Math.PI / 2, 0]} arc={Math.PI} />
      <VehiclePart p={[side * 1.01, 0.41, -2.22]} s={[0.25, 0.41, 0.05]} c="#3c505a" surface="rubber" />
    </group>)}
    <VehicleWheel position={[0, 0.475, 2.08]} radius={0.46} width={0.245} side={1} />
    <VehicleCylinder p={[-0.137, 0.475, 2.08]} s={[0.5, 0.028, 0.5]} c="#a9bac3" rotation={[0, 0, Math.PI / 2]} />
    <VehicleTorus position={[0, 0.475, 2.08]} radius={0.57} tube={0.045} c={blue} rotation={[0, Math.PI / 2, 0]} arc={Math.PI} />
    {[-0.2, 0.2].map((x) => <VehicleCylinder key={x} p={[x, 0.82, 2.06]} s={[0.055, 0.69, 0.055]} c="#9eafb7" rotation={[-0.09, 0, 0]} />)}
    <VehiclePart p={[0, 0.69, -0.16]} s={[1.8, 0.2, 4.19]} c="#526875" surface="metal" soft />

    {/* Cargo compartment has real depth and a level threshold for unloading. */}
    <VehiclePart p={[0, 0.875, -1.08]} s={[2.16, 0.15, 2.94]} c="#8199a7" surface="metal" soft />
    <VehiclePart p={[0, 0.961, -1.08]} s={[1.95, 0.025, 2.73]} c="#b9c8cb" shadow={false} />
    <VehiclePart p={[0, 1.86, 0.35]} s={[2.1, 1.82, 0.09]} c={white} soft />
    <VehiclePart p={[0, 2.813, -1.08]} s={[2.2, 0.12, 2.99]} c={white} soft />
    <VehiclePart p={[0, 2.882, -1.08]} s={[1.67, 0.018, 2.34]} c="#81afcc" shadow={false} />
    {([-1, 1] as const).map((side) => <group key={side}>
      {/* Side panels slide forward, leaving the back half of the box visible. */}
      <VehiclePart p={[side * 1.043, showCargo ? 1.25 : 1.84, showCargo ? -1.08 : openRear ? -0.4 : -1.08]} s={[0.075, showCargo ? 0.55 : 1.76, showCargo ? 2.78 : openRear ? 1.46 : 2.78]} c={white} soft />
      <VehiclePart p={[side * 1.088, 1.24, showCargo ? -1.08 : openRear ? -0.4 : -1.08]} s={[0.025, 0.28, showCargo ? 2.78 : openRear ? 1.46 : 2.78]} c={blue} shadow={false} />
      <VehiclePart p={[side * 1.09, 2.71, -1.08]} s={[0.045, 0.055, 2.78]} c="#b1c2cc" surface="metal" />
      <VehiclePart p={[side * 1.033, 1.84, -2.48]} s={[0.09, 1.85, 0.085]} c={blue} />
      {showCargo && <>
        <VehiclePart p={[side * 1.043, 1.77, -1.08]} s={[0.055, 0.055, 2.78]} c="#8ea7b5" surface="metal" />
        <VehiclePart p={[side * 1.033, 2.07, -1.08]} s={[0.06, 1.39, 0.06]} c="#8ea7b5" surface="metal" />
      </>}
      <VehiclePart p={[side * 1.115, showCargo ? 1.44 : 1.83, showCargo ? -1.58 : openRear ? -0.83 : -1.58]} s={[0.025, 0.065, 0.24]} c="#506c7e" surface="metal" soft />
      <Text position={[side * 1.1, showCargo ? 1.245 : 2.16, showCargo ? -1.08 : openRear ? -0.36 : -0.68]} rotation={[0, side * Math.PI / 2, 0]} fontSize={brandFontSize(0.16)} color={showCargo ? "#eaf4f7" : "#4a83b0"} fontWeight={800} anchorX="center" anchorY="middle">{BRAND_WORDMARK}</Text>
      <VehiclePart p={[side * 0.91, 0.97, -2.567]} s={[0.2, 0.14, 0.065]} c="#c46c65" surface="light" soft />
    </group>)}
    <VehiclePart p={[0, 0.7, -2.51]} s={[2.17, 0.15, 0.16]} c="#70899a" surface="metal" soft />
    <VehiclePart p={[0, 0.704, -2.599]} s={[0.49, 0.105, 0.02]} c="#ebf1ed" shadow={false} />
    {(openRear || showCargo) && <group>
      <VehiclePart p={[0, 2.707, -2.48]} s={[1.99, 0.135, 0.14]} c="#b5c5cd" surface="metal" soft />
      {[-0.46, 0.46].map((x) => [-1.94, -1.02].map((z) => <group key={`${x}/${z}`}>
        <VehiclePart p={[x, 1.252, z]} s={[0.8, 0.57, 0.71]} c="#bd9d6d" soft />
        <VehiclePart p={[x, 1.542, z]} s={[0.08, 0.018, 0.71]} c="#dbbc8c" shadow={false} />
        <VehiclePart p={[x + 0.2, 1.28, z - 0.36]} s={[0.18, 0.17, 0.013]} c="#ece5d3" shadow={false} />
      </group>))}
      {[-0.46, 0.46].map((x) => <group key={x}>
        <VehiclePart p={[x, 1.827, -1.02]} s={[0.79, 0.57, 0.7]} c="#c7a778" soft />
        <VehiclePart p={[x, 2.117, -1.02]} s={[0.08, 0.016, 0.7]} c="#e0c391" shadow={false} />
      </group>)}
    </group>}
    {!openRear && <group>
      <VehiclePart p={[0, showCargo ? 1.25 : 1.84, -2.483]} s={[1.96, showCargo ? 0.55 : 1.75, 0.07]} c={white} soft />
      <VehiclePart p={[0, 1.24, -2.527]} s={[1.96, 0.28, 0.025]} c={blue} shadow={false} />
      <VehiclePart p={[0.64, showCargo ? 1.4 : 1.74, -2.538]} s={[0.07, showCargo ? 0.2 : 0.29, 0.025]} c="#566f80" surface="metal" soft />
    </group>}

    {/* Narrow driver cab and handlebar keep the three-wheeler silhouette clear. */}
    <VehiclePart p={[0, 0.92, 1.12]} s={[1.6, 0.17, 1.95]} c={blue} soft />
    <VehiclePart p={[0, 1.355, 0.65]} s={[0.83, 0.18, 0.68]} c="#3c505d" surface="rubber" soft />
    <VehiclePart p={[0, 1.65, 0.36]} s={[0.82, 0.58, 0.17]} c="#3c505d" surface="rubber" rotation={[0.08, 0, 0]} soft />
    <VehiclePart p={[0, 1.26, 1.88]} s={[1.4, 0.69, 0.88]} c={blue} soft />
    <VehiclePart p={[0, 1.02, 2.386]} s={[1.4, 0.14, 0.19]} c="#6e90a6" surface="metal" soft />
    <VehiclePart p={[0, 1.49, 2.335]} s={[0.51, 0.2, 0.06]} c="#e7eef0" surface="light" soft />
    <VehiclePart p={[0, 1.14, 2.493]} s={[0.44, 0.12, 0.025]} c="#dce8ed" shadow={false} />
    <VehiclePart p={[0, 2.115, 2.27]} s={[1.45, 0.99, 0.07]} c={navy} rotation={[-0.13, 0, 0]} soft />
    <VehiclePart p={[0, 2.115, 2.317]} s={[1.28, 0.83, 0.027]} c="#7198ac" surface="glass" rotation={[-0.13, 0, 0]} shadow={false} />
    <VehiclePart p={[-0.35, 2.14, 2.347]} s={[0.055, 0.67, 0.014]} c="#a4c4d0" surface="glass" rotation={[-0.13, 0, -0.1]} shadow={false} />
    <VehiclePart p={[0.06, 1.789, 2.375]} s={[0.59, 0.027, 0.02]} c="#3f5e70" rotation={[0, 0, 0.04]} shadow={false} />
    <VehiclePart p={[0, 2.718, 1.32]} s={[1.65, 0.12, 2]} c={blue} soft />
    {([-1, 1] as const).map((side) => <group key={side}>
      <VehiclePart p={[side * 0.75, 1.13, 1.1]} s={[0.1, 0.4, 1.77]} c={blue} soft />
      <VehiclePart p={[side * 0.738, 2.015, 0.47]} s={[0.07, 1.27, 0.07]} c="#7190a2" surface="metal" />
      <VehiclePart p={[side * 0.744, 2.15, 2.26]} s={[0.07, 1.08, 0.07]} c={blue} rotation={[-0.13, 0, 0]} />
      <VehiclePart p={[side * 0.88, 2.125, 2.13]} s={[0.25, 0.045, 0.045]} c="#536d7e" surface="metal" />
      <VehiclePart p={[side * 1.006, 2.15, 2.13]} s={[0.11, 0.23, 0.16]} c={navy} soft />
      <VehiclePart p={[side * 1.071, 2.15, 2.13]} s={[0.018, 0.17, 0.11]} c="#adc9d2" surface="glass" shadow={false} />
      <VehiclePart p={[side * 0.57, 1.45, 2.344]} s={[0.13, 0.1, 0.04]} c="#d7af68" surface="light" soft />
    </group>)}
    <VehicleCylinder p={[0, driver ? 1.369 : 1.485, driver ? 1.53 : 1.51]} s={[0.067, driver ? 0.49 : 0.74, 0.067]} c="#677f8c" rotation={[-0.36, 0, 0]} />
    <VehicleCylinder p={[0, driver ? 1.6 : 1.85, driver ? 1.442 : 1.383]} s={[0.045, driver ? 0.57 : 0.93, 0.045]} c="#a2b3bc" rotation={[0, 0, Math.PI / 2]} />
    {(driver ? [-0.25, 0.25] : [-0.47, 0.47]).map((x) => <VehicleCylinder key={x} p={[x, driver ? 1.6 : 1.85, driver ? 1.442 : 1.383]} s={[0.075, 0.19, 0.075]} c="#314754" surface="rubber" rotation={[0, 0, Math.PI / 2]} />)}
    <VehiclePart p={[0, driver ? 1.49 : 1.742, 1.575]} s={[0.52, 0.18, 0.26]} c="#536f83" soft />
    <VehiclePart p={[0, driver ? 1.593 : 1.845, 1.577]} s={[0.27, 0.021, 0.15]} c="#a4c1cc" surface="glass" shadow={false} />
    {driver && <group position={[0, 0.04, 1.1]} rotation={[0, Math.PI, 0]} scale={0.9}><MiniVehicleDriver /></group>}
  </group>;
}
