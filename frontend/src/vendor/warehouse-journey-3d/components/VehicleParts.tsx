import { BoxGeometry, CylinderGeometry, LatheGeometry, MeshStandardMaterial, TorusGeometry, Vector2 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Vec3 } from "@/data/warehouse";

type Surface = "paint" | "metal" | "rubber" | "glass" | "light";
type PartProps = { p: Vec3; s: Vec3; c: string; surface?: Surface; soft?: boolean; rotation?: Vec3; shadow?: boolean };
const box = new BoxGeometry(1, 1, 1);
const roundedBox = new RoundedBoxGeometry(1, 1, 1, 2, 0.065);
const cylinder = new CylinderGeometry(0.5, 0.5, 1, 20);
const materialCache = new Map<string, MeshStandardMaterial>();
const tireCache = new Map<string, LatheGeometry>();
const torusCache = new Map<string, TorusGeometry>();
const finishes = {
  paint: { roughness: 0.58, metalness: 0.12 },
  metal: { roughness: 0.38, metalness: 0.5 },
  rubber: { roughness: 0.96, metalness: 0 },
  glass: { roughness: 0.19, metalness: 0.18 },
  light: { roughness: 0.3, metalness: 0.05 },
};

export function vehicleMaterial(color: string, surface: Surface = "paint") {
  const key = `${surface}/${color}`;
  if (!materialCache.has(key)) materialCache.set(key, new MeshStandardMaterial({
    color, ...finishes[surface], ...(surface === "light" ? { emissive: color, emissiveIntensity: 0.12 } : {}),
  }));
  return materialCache.get(key)!;
}

export function VehiclePart({ p, s, c, surface = "paint", soft = false, rotation, shadow = true }: PartProps) {
  return <mesh position={p} scale={s} rotation={rotation} geometry={soft ? roundedBox : box} material={vehicleMaterial(c, surface)} castShadow={shadow} receiveShadow dispose={null} />;
}

export function VehicleCylinder({ p, s, c, surface = "metal", rotation, shadow = true }: PartProps) {
  return <mesh position={p} scale={s} rotation={rotation} geometry={cylinder} material={vehicleMaterial(c, surface)} castShadow={shadow} receiveShadow dispose={null} />;
}

export function VehicleTorus({ position, radius, tube, c, surface = "metal", rotation, arc = Math.PI * 2 }: {
  position: Vec3; radius: number; tube: number; c: string; surface?: Surface; rotation?: Vec3; arc?: number;
}) {
  const key = `${radius}/${tube}/${arc}`;
  if (!torusCache.has(key)) torusCache.set(key, new TorusGeometry(radius, tube, 6, 20, arc));
  return <mesh position={position} rotation={rotation} geometry={torusCache.get(key)} material={vehicleMaterial(c, surface)} castShadow receiveShadow dispose={null} />;
}

export function VehicleWheel({ position, radius, width, side }: { position: Vec3; radius: number; width: number; side: -1 | 1 }) {
  const key = `${radius}/${width}`;
  if (!tireCache.has(key)) tireCache.set(key, new LatheGeometry([
    new Vector2(0, -width / 2), new Vector2(radius * 0.77, -width / 2),
    new Vector2(radius * 0.95, -width * 0.34), new Vector2(radius, 0),
    new Vector2(radius * 0.95, width * 0.34), new Vector2(radius * 0.77, width / 2), new Vector2(0, width / 2),
  ], 20));
  const face = side * (width / 2 + 0.008);
  return <group position={position}>
    <mesh geometry={tireCache.get(key)} material={vehicleMaterial("#293943", "rubber")} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow dispose={null} />
    <VehicleCylinder p={[face, 0, 0]} s={[radius * 1.1, 0.035, radius * 1.1]} c="#a9bac3" rotation={[0, 0, Math.PI / 2]} />
    <VehicleTorus position={[face + side * 0.025, 0, 0]} radius={radius * 0.43} tube={radius * 0.045} c="#637a87" rotation={[0, Math.PI / 2, 0]} />
    <VehicleCylinder p={[face + side * 0.035, 0, 0]} s={[radius * 0.34, 0.07, radius * 0.34]} c="#506775" rotation={[0, 0, Math.PI / 2]} />
    {[0, 1, 2, 3, 4].map((index) => {
      const angle = index * Math.PI * 2 / 5;
      return <VehicleCylinder key={index} p={[face + side * 0.028, Math.sin(angle) * radius * 0.29, Math.cos(angle) * radius * 0.29]} s={[radius * 0.07, 0.025, radius * 0.07]} c="#e0e8eb" rotation={[0, 0, Math.PI / 2]} shadow={false} />;
    })}
  </group>;
}
