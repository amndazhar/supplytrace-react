import Text from "./SceneText";
import { CircleGeometry, ExtrudeGeometry, Shape } from "three";
import { BRAND_WORDMARK, brandFontSize } from "@/config/demo";
import { VehicleCylinder, VehiclePart, VehicleTorus, VehicleWheel, vehicleMaterial } from "./VehicleParts";

function profile(points: [number, number][], width: number, bevel = false) {
  const shape = new Shape();
  shape.moveTo(...points[0]);
  points.slice(1).forEach(([z, y]) => shape.lineTo(z, y));
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: width, bevelEnabled: bevel, bevelSize: 0.055, bevelThickness: 0.055, bevelSegments: 2, curveSegments: 8, steps: 1 });
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(width / 2, 0, 0);
  return geometry;
}

const cabShape = new Shape();
cabShape.moveTo(2.66, 1.13);
cabShape.lineTo(3.28, 1.13);
cabShape.quadraticCurveTo(3.42, 1.53, 4.05, 1.53);
cabShape.quadraticCurveTo(4.68, 1.53, 4.82, 1.13);
cabShape.lineTo(5.68, 1.13);
cabShape.lineTo(5.68, 2.16);
cabShape.lineTo(5.36, 3.39);
cabShape.lineTo(5.03, 3.72);
cabShape.lineTo(2.66, 3.72);
cabShape.closePath();
const cab = new ExtrudeGeometry(cabShape, { depth: 2.97, bevelEnabled: true, bevelSize: 0.055, bevelThickness: 0.055, bevelSegments: 2, curveSegments: 8, steps: 1 });
cab.rotateY(-Math.PI / 2);
cab.translate(1.485, 0, 0);
const windowFrame = profile([[2.97, 2.28], [2.97, 3.49], [4.98, 3.49], [5.28, 3.16], [5.46, 2.28]], 0.035);
const sideWindow = profile([[3.05, 2.38], [3.05, 3.38], [4.93, 3.38], [5.18, 3.1], [5.34, 2.38]], 0.018);
const contact = new CircleGeometry(1, 28);

export default function VehicleTruck({ blue = false, hovered = false, openRear = false }: { blue?: boolean; hovered?: boolean; openRear?: boolean }) {
  const paint = blue ? "#3e7fbd" : "#d7e3e9";
  const edge = blue ? "#73a0c4" : "#eef4f6";
  return <group>
    <mesh geometry={contact} position={[0, 0.067, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.64, 5.25, 1]}>
      <meshBasicMaterial color="#375363" transparent opacity={0.09} depthWrite={false} />
    </mesh>
    {[-0.88, 0.88].map((x) => <VehiclePart key={x} p={[x, 0.91, -0.02]} s={[0.19, 0.24, 10.45]} c="#405663" surface="metal" />)}
    {[-3.8, -1.5, 4.05].map((z) => <VehicleCylinder key={z} p={[0, 0.65, z]} s={[0.17, 2.9, 0.17]} c="#40515b" rotation={[0, 0, Math.PI / 2]} />)}
    <VehiclePart p={[0, 1.15, -1.51]} s={[3.27, 0.21, 7.86]} c="#9cabb5" surface="metal" soft />
    {openRear ? <>
      {[-1, 1].map((side) => <VehiclePart key={side} p={[side * 1.565, 2.64, -1.5]} s={[0.12, 2.9, 7.8]} c={hovered ? "#ffffff" : "#f3f6f6"} soft />)}
      <VehiclePart p={[0, 2.64, 2.34]} s={[3.25, 2.9, 0.12]} c="#e6edf0" soft />
      <VehiclePart p={[0, 1.24, -1.5]} s={[3.1, 0.03, 7.8]} c="#b6c5cc" surface="metal" />
      <VehiclePart p={[0, 4.07, -1.5]} s={[3.15, 0.1, 7.8]} c="#dce5e9" />
    </> : <VehiclePart p={[0, 2.64, -1.5]} s={[3.25, 2.9, 7.8]} c={hovered ? "#ffffff" : "#f3f6f6"} soft />}
    <VehiclePart p={[0, 4.12, -1.5]} s={[3.31, 0.1, 7.86]} c="#dbe6eb" soft />
    <VehiclePart p={[0, 4.18, -1.5]} s={[1.74, 0.018, 5.84]} c="#7eadd0" shadow={false} />
    {([-1, 1] as const).map((side) => <group key={side}>
      <VehiclePart p={[side * 1.643, 1.47, -1.5]} s={[0.035, 0.22, 7.65]} c="#729cc0" shadow={false} />
      <VehiclePart p={[side * 1.647, 3.88, -1.5]} s={[0.025, 0.06, 7.72]} c="#d0dde4" shadow={false} />
      <VehiclePart p={[side * 1.654, 2.87, -1.2]} s={[0.025, 0.42, 2.7]} c="#eef4f7" shadow={false} />
      <Text position={[side * 1.68, 2.86, -1.2]} rotation={[0, side * Math.PI / 2, 0]} fontSize={brandFontSize(0.3)} color="#5688b1" fontWeight={800} anchorX="center" anchorY="middle">{BRAND_WORDMARK}</Text>
      {[-4.9, -2.8, -0.4, 2.1].map((z) => <VehiclePart key={z} p={[side * 1.669, 1.4, z]} s={[0.025, 0.055, 0.23]} c="#d5ac62" surface="light" shadow={false} />)}
      {[-3.8, -1.5].map((z) => <VehicleWheel key={z} position={[side * 1.51, 0.63, z]} radius={0.61} width={0.42} side={side} />)}
      <VehicleWheel position={[side * 1.51, 0.66, 4.05]} radius={0.64} width={0.39} side={side} />
      <VehicleTorus position={[side * 1.55, 0.66, 4.05]} radius={0.79} tube={0.06} c="#3f5665" rotation={[0, Math.PI / 2, 0]} arc={Math.PI} />
      <VehiclePart p={[side * 1.65, 0.51, -4.54]} s={[0.045, 0.48, 0.43]} c="#354952" surface="rubber" />
      <VehiclePart p={[side * 1.59, 0.74, 2.95]} s={[0.41, 0.14, 0.94]} c="#778e9d" surface="metal" soft />
      <VehiclePart p={[side * 1.73, 0.82, 2.95]} s={[0.28, 0.025, 0.8]} c="#c4d1d8" surface="metal" shadow={false} />
    </group>)}
    <mesh geometry={cab} material={vehicleMaterial(hovered ? edge : paint)} castShadow receiveShadow dispose={null} />
    <VehiclePart p={[0, 3.76, 3.92]} s={[2.83, 0.11, 2.26]} c={edge} soft />
    <VehiclePart p={[0, 2.82, 5.6]} s={[2.66, 1.23, 0.055]} c="#35546a" rotation={[-0.25, 0, 0]} soft />
    <VehiclePart p={[0, 2.82, 5.638]} s={[2.48, 1.05, 0.025]} c="#5c849b" surface="glass" rotation={[-0.25, 0, 0]} shadow={false} />
    <VehiclePart p={[-0.52, 2.85, 5.667]} s={[0.1, 0.89, 0.012]} c="#91b1c3" surface="glass" rotation={[-0.25, 0, -0.12]} shadow={false} />
    <VehiclePart p={[-0.59, 2.39, 5.763]} s={[0.6, 0.035, 0.025]} c="#354e60" rotation={[0, 0, 0.06]} shadow={false} />
    <VehiclePart p={[0.59, 2.39, 5.763]} s={[0.6, 0.035, 0.025]} c="#354e60" rotation={[0, 0, 0.06]} shadow={false} />
    {([-1, 1] as const).map((side) => <group key={side}>
      <mesh position={[side * 1.529, 0, 0]} geometry={windowFrame} material={vehicleMaterial("#466476")} castShadow receiveShadow dispose={null} />
      <mesh position={[side * 1.558, 0, 0]} geometry={sideWindow} material={vehicleMaterial("#6b8fa2", "glass")} receiveShadow dispose={null} />
      <VehiclePart p={[side * 1.583, 2.92, 3.46]} s={[0.025, 1.01, 0.065]} c={paint} shadow={false} />
      <VehiclePart p={[side * 1.545, 1.91, 3.69]} s={[0.024, 0.53, 1.35]} c={blue ? "#548bc0" : "#e4edf0"} shadow={false} />
      <VehiclePart p={[side * 1.579, 2.2, 3.23]} s={[0.06, 0.065, 0.29]} c="#4a677a" surface="metal" soft />
      <VehiclePart p={[side * 1.56, 1.56, 3.34]} s={[0.025, 0.025, 0.78]} c="#9aafbc" shadow={false} />
      <VehiclePart p={[side * 1.69, 2.9, 5.13]} s={[0.32, 0.07, 0.1]} c="#425c6e" surface="metal" />
      <VehiclePart p={[side * 1.88, 2.88, 5.17]} s={[0.15, 0.48, 0.28]} c="#3e586a" soft />
      <VehiclePart p={[side * 1.969, 2.88, 5.17]} s={[0.018, 0.36, 0.2]} c="#a5c5d2" surface="glass" shadow={false} />
      <VehiclePart p={[side * 1.14, 1.85, 5.73]} s={[0.46, 0.22, 0.11]} c="#e5edf1" surface="light" soft />
      <VehiclePart p={[side * 1.41, 1.85, 5.72]} s={[0.12, 0.17, 0.09]} c="#dcb067" surface="light" soft />
      <VehiclePart p={[side * 1.29, 1.31, -5.444]} s={[0.27, 0.14, 0.07]} c="#bd675f" surface="light" soft />
      <VehiclePart p={[side * 1.055, 1.31, -5.445]} s={[0.13, 0.12, 0.07]} c="#edf3ee" surface="light" soft />
    </group>)}
    <VehiclePart p={[0, 1.49, 5.76]} s={[1.61, 0.44, 0.055]} c="#355163" soft />
    {[1.37, 1.49, 1.61].map((y) => <VehiclePart key={y} p={[0, y, 5.799]} s={[1.37, 0.035, 0.025]} c="#8ca4b5" surface="metal" shadow={false} />)}
    <VehiclePart p={[0, 1.05, 5.75]} s={[3.15, 0.24, 0.3]} c="#607b8d" surface="metal" soft />
    <VehiclePart p={[0, 1.04, 5.915]} s={[0.57, 0.15, 0.025]} c="#e8eff0" shadow={false} />
    <VehiclePart p={[0, 2.03, 5.754]} s={[0.28, 0.07, 0.04]} c="#b6d0dd" surface="metal" shadow={false} />
    <VehiclePart p={[0, 0.98, openRear ? -5.3 : -5.52]} s={[3.27, 0.17, 0.25]} c="#78919f" surface="metal" soft />
    {([-1, 1] as const).map((side) => <group key={side} position={[side * (openRear ? 1.69 : 1.6), 0, -5.434]} rotation={[0, openRear ? -side * Math.PI * 1.5 : 0, 0]}>
      <VehiclePart p={[-side * 0.805, 2.67, 0]} s={[1.53, 2.58, 0.05]} c="#e8eff1" soft />
      <VehiclePart p={[-side * 0.98, 2.7, -0.045]} s={[0.04, 2.29, 0.028]} c="#92a8b5" surface="metal" />
      <VehiclePart p={[-side * 0.98, 2.03, -0.07]} s={[0.18, 0.09, 0.035]} c="#536f80" surface="metal" />
      {[1.65, 2.7, 3.7].map((y) => <VehiclePart key={y} p={[-side * 0.21, y, -0.052]} s={[0.19, 0.085, 0.055]} c="#a9bcc6" surface="metal" soft />)}
    </group>)}
  </group>;
}
