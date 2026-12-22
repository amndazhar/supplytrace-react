import { Billboard } from "@react-three/drei";
import Text from "./SceneText";
import { useEffect, useMemo } from "react";
import { BoxGeometry, Shape, ShapeGeometry } from "three";

export type VehicleSelectionProps = {
  id: string;
  type: "truck" | "tricycle" | "forklift";
  selected: boolean;
  hovered: boolean;
  status?: string;
  /** Local X width and local Z length, including a small clearance around the vehicle. */
  dimensions?: [width: number, length: number];
  height?: number;
};

const BOX = new BoxGeometry(1, 1, 1);
const NO_RAYCAST = () => null;
const BLUE = "#256ae8";
const DEFAULTS = {
  truck: { dimensions: [4.3, 12] as [number, number], height: 4.45, status: "En route" },
  tricycle: { dimensions: [2.6, 5.7] as [number, number], height: 3.05, status: "Courier" },
  forklift: { dimensions: [2.65, 4.9] as [number, number], height: 3.55, status: "Working" },
};

function capsule(width: number, height: number) {
  const shape = new Shape();
  const radius = height / 2;
  const half = width / 2 - radius;
  shape.moveTo(-half, -radius);
  shape.lineTo(half, -radius);
  shape.absarc(half, 0, radius, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-half, radius);
  shape.absarc(-half, 0, radius, Math.PI / 2, Math.PI * 1.5, false);
  shape.closePath();
  return new ShapeGeometry(shape, 20);
}

function MarkBar({ position, scale, opacity }: {
  position: [number, number, number];
  scale: [number, number, number];
  opacity: number;
}) {
  return <mesh geometry={BOX} position={position} scale={scale} raycast={NO_RAYCAST} renderOrder={4} dispose={null}>
    <meshBasicMaterial color={BLUE} toneMapped={false} transparent opacity={opacity} depthWrite={false} depthTest={false} />
  </mesh>;
}

/** Decorative selection follows its parent vehicle's position and heading. */
export default function WarehouseVehicleSelection({
  id, type, selected, hovered, status, dimensions, height,
}: VehicleSelectionProps) {
  const defaults = DEFAULTS[type];
  const [width, length] = dimensions ?? defaults.dimensions;
  const roof = height ?? defaults.height;
  const label = status ?? defaults.status;
  const fontSize = type === "truck" ? 0.34 : 0.29;
  const idWidth = id.length * fontSize * 0.59;
  const statusWidth = label.length * fontSize * 0.49;
  const gap = 0.29;
  const badgeWidth = idWidth + statusWidth + gap + 0.85;
  const badgeHeight = fontSize * 1.95;
  const badgeGeometry = useMemo(() => capsule(badgeWidth, badgeHeight), [badgeWidth, badgeHeight]);
  useEffect(() => () => badgeGeometry.dispose(), [badgeGeometry]);
  const cornerLength = Math.min(width * 0.29, 1.08);
  const stroke = selected ? 0.064 : 0.046;
  const opacity = selected ? 0.94 : 0.4;

  if (!selected && !hovered) return null;

  return <group>
    {([-1, 1] as const).flatMap((xSide) => ([-1, 1] as const).map((zSide) => {
      const x = xSide * width / 2;
      const z = zSide * length / 2;
      return <group key={`${xSide}-${zSide}`}>
        <MarkBar position={[x - xSide * cornerLength / 2, 0.13, z]} scale={[cornerLength, stroke, stroke]} opacity={opacity * 0.8} />
        <MarkBar position={[x, 0.13, z - zSide * cornerLength / 2]} scale={[stroke, stroke, cornerLength]} opacity={opacity * 0.8} />
        {selected && <>
          <MarkBar position={[x, 0.36, z]} scale={[stroke, 0.46, stroke]} opacity={opacity * 0.8} />
          <MarkBar position={[x - xSide * cornerLength / 2, roof, z]} scale={[cornerLength, stroke, stroke]} opacity={opacity} />
          <MarkBar position={[x, roof, z - zSide * cornerLength / 2]} scale={[stroke, stroke, cornerLength]} opacity={opacity} />
          <MarkBar position={[x, roof - 0.23, z]} scale={[stroke, 0.46, stroke]} opacity={opacity} />
        </>}
      </group>;
    }))}
    {selected && <Billboard position={[0, roof + 1.15, 0]}>
      <mesh geometry={badgeGeometry} raycast={NO_RAYCAST} renderOrder={6}>
        <meshBasicMaterial color={BLUE} toneMapped={false} depthTest={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, -badgeHeight / 2 - 0.095, 0.005]} rotation={[0, 0, -Math.PI / 2]} raycast={NO_RAYCAST} renderOrder={6}>
        <circleGeometry args={[0.22, 3]} />
        <meshBasicMaterial color={BLUE} toneMapped={false} depthTest={false} depthWrite={false} />
      </mesh>
      <Text position={[-badgeWidth / 2 + 0.42, 0.015, 0.035]} fontSize={fontSize} fontWeight={750}
        color="#ffffff" anchorX="left" anchorY="middle" raycast={NO_RAYCAST} renderOrder={7}
        material-toneMapped={false} material-depthTest={false} material-depthWrite={false}>{id}</Text>
      <Text position={[-badgeWidth / 2 + 0.42 + idWidth + gap, 0.015, 0.035]} fontSize={fontSize * 0.94} fontWeight={450}
        color="#dceaff" anchorX="left" anchorY="middle" raycast={NO_RAYCAST} renderOrder={7}
        material-toneMapped={false} material-depthTest={false} material-depthWrite={false}>{label}</Text>
    </Billboard>}
  </group>;
}
