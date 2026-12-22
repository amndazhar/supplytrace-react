import { useFrame } from "@react-three/fiber";
import { useRef, type MutableRefObject } from "react";
import { Euler, Group, MathUtils, Quaternion, SphereGeometry, Vector3 } from "three";
import type { Vec3 } from "@/data/warehouse";
import { VehicleCylinder, VehiclePart, VehicleTorus, VehicleWheel, vehicleMaterial } from "./VehicleParts";

const graphite = "#34434c";
const metal = "#71818a";
const rubber = "#26353d";
const driverSphere = new SphereGeometry(0.5, 12, 8);
const helmetDome = new SphereGeometry(0.5, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2);

function DriverLimb({ from, to, width, color }: { from: Vec3; to: Vec3; width: number; color: string }) {
  const start = new Vector3(...from);
  const end = new Vector3(...to);
  const direction = end.clone().sub(start);
  const midpoint = start.clone().add(end).multiplyScalar(0.5);
  const angle = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize()));
  return <VehicleCylinder p={[midpoint.x, midpoint.y, midpoint.z]} s={[width, direction.length(), width]} c={color} rotation={[angle.x, angle.y, angle.z]} />;
}

export function MiniVehicleDriver() {
  const uniform = "#397aa9";
  const trousers = "#315d7d";
  const skin = "#c99470";
  return <group>
    <VehiclePart p={[0, 1.55, 0.22]} s={[0.65, 0.2, 0.43]} c={trousers} soft />
    <VehiclePart p={[0, 1.82, 0.21]} s={[0.68, 0.65, 0.46]} c={uniform} soft rotation={[-0.06, 0, 0]} />
    <VehiclePart p={[0, 1.55, -0.024]} s={[0.64, 0.055, 0.028]} c={rubber} shadow={false} />
    <VehiclePart p={[0.17, 1.91, -0.033]} s={[0.18, 0.14, 0.025]} c="#6b9ebd" shadow={false} />
    <VehiclePart p={[0, 2.16, 0.19]} s={[0.17, 0.17, 0.17]} c={skin} soft />
    <mesh geometry={driverSphere} material={vehicleMaterial(skin)} position={[0, 2.42, 0.18]} scale={[0.5, 0.57, 0.47]} castShadow receiveShadow dispose={null} />
    <mesh geometry={driverSphere} material={vehicleMaterial(skin)} position={[0, 2.415, -0.06]} scale={[0.065, 0.09, 0.07]} castShadow dispose={null} />
    {[-0.11, 0.11].map((x) => <mesh key={x} geometry={driverSphere} material={vehicleMaterial(graphite)} position={[x, 2.47, -0.035]} scale={[0.03, 0.032, 0.024]} dispose={null} />)}
    <VehicleCylinder p={[0, 2.674, 0.18]} s={[0.62, 0.04, 0.57]} c="#e4bb52" />
    <mesh geometry={helmetDome} material={vehicleMaterial("#e6bf5c")} position={[0, 2.675, 0.18]} scale={[0.59, 0.34, 0.54]} castShadow receiveShadow dispose={null} />
    <VehiclePart p={[0, 2.665, -0.038]} s={[0.55, 0.045, 0.23]} c="#e4bb52" soft />
    {([-1, 1] as const).map((side) => <group key={side}>
      <DriverLimb from={[side * 0.2, 1.53, 0.2]} to={[side * 0.2, 1.4, -0.21]} width={0.25} color={trousers} />
      <DriverLimb from={[side * 0.2, 1.4, -0.21]} to={[side * 0.2, 1.09, -0.34]} width={0.225} color={trousers} />
      <VehiclePart p={[side * 0.2, 1.065, -0.46]} s={[0.25, 0.13, 0.38]} c={rubber} surface="rubber" soft />
      <DriverLimb from={[side * 0.35, 2.04, 0.17]} to={[side * 0.41, 1.81, -0.12]} width={0.2} color={uniform} />
      <DriverLimb from={[side * 0.41, 1.81, -0.12]} to={[side * 0.23, 1.73, -0.38]} width={0.175} color={uniform} />
      <mesh geometry={driverSphere} material={vehicleMaterial(skin)} position={[side * 0.23, 1.73, -0.38]} scale={[0.145, 0.16, 0.14]} castShadow receiveShadow dispose={null} />
    </group>)}
  </group>;
}

export default function VehicleForklift({ hovered, liftRef, driver = false }: { hovered: boolean; liftRef?: MutableRefObject<number>; driver?: boolean }) {
  const liftGroup = useRef<Group>(null);
  const yellow = hovered ? "#f0c45d" : "#ddb04b";
  const yellowLight = hovered ? "#f6d681" : "#e9c46a";

  useFrame(() => {
    if (liftGroup.current) liftGroup.current.position.y = MathUtils.clamp(liftRef?.current ?? 0, 0, 1.4);
  });

  return <group>
    {/* The load axle sits forward of the open operator compartment. */}
    <VehiclePart p={[0, 0.57, 0]} s={[1.78, 0.45, 2.5]} c={graphite} surface="metal" soft />
    <VehiclePart p={[0, 0.86, 0.8]} s={[1.9, 0.91, 1]} c={yellow} soft />
    <VehiclePart p={[0, 1.22, 0.79]} s={[1.7, 0.11, 0.88]} c={yellowLight} soft />
    <VehiclePart p={[0, 0.94, -0.32]} s={[1.63, 0.17, 1.36]} c={graphite} surface="metal" soft />
    <VehiclePart p={[0, 0.78, -1.01]} s={[1.77, 0.42, 0.44]} c={yellow} soft />

    {([-1, 1] as const).map((side) => <group key={side}>
      <VehicleWheel position={[side * 0.88, 0.44, -0.86]} radius={0.43} width={0.31} side={side} />
      <VehicleWheel position={[side * 0.88, 0.34, 0.94]} radius={0.33} width={0.27} side={side} />
      <VehiclePart p={[side * 0.77, 0.94, -0.87]} s={[0.31, 0.13, 0.89]} c={yellow} soft />
      <VehiclePart p={[side * 0.79, 0.69, 0.1]} s={[0.24, 0.12, 0.62]} c={metal} surface="metal" soft />
      <VehiclePart p={[side * 0.82, 0.76, 0.09]} s={[0.24, 0.04, 0.5]} c={rubber} surface="rubber" />
      <VehiclePart p={[side * 0.953, 0.97, 0.83]} s={[0.025, 0.29, 0.43]} c={graphite} surface="metal" />
      {[0.69, 0.81, 0.93].map((z) => <VehiclePart key={z} p={[side * 0.972, 0.97, z]} s={[0.012, 0.22, 0.026]} c={metal} surface="metal" shadow={false} />)}
      <VehiclePart p={[side * 0.58, 0.93, 1.314]} s={[0.23, 0.13, 0.027]} c="#c67965" surface="light" soft shadow={false} />
      <VehiclePart p={[side * 0.73, 0.98, -1.244]} s={[0.25, 0.18, 0.055]} c={graphite} soft />
      <VehiclePart p={[side * 0.73, 0.99, -1.276]} s={[0.17, 0.1, 0.016]} c="#e9eadc" surface="light" soft shadow={false} />
    </group>)}
    <VehiclePart p={[0, 0.61, 1.319]} s={[1.68, 0.23, 0.1]} c={graphite} surface="rubber" soft />
    <VehiclePart p={[0, 1.01, 1.316]} s={[0.62, 0.25, 0.025]} c={graphite} surface="metal" />
    {[0.95, 1.02, 1.09].map((y) => <VehiclePart key={y} p={[0, y, 1.334]} s={[0.53, 0.025, 0.012]} c={metal} surface="metal" shadow={false} />)}

    {/* Seat and controls remain visible through the guard and mast. */}
    <VehiclePart p={[0, 1.16, 0.32]} s={[0.64, 0.32, 0.58]} c={graphite} surface="metal" soft />
    <VehiclePart p={[0, 1.37, 0.26]} s={[0.79, 0.19, 0.72]} c="#384850" surface="rubber" soft />
    <VehiclePart p={[0, 1.67, 0.61]} s={[0.77, 0.62, 0.18]} c="#384850" surface="rubber" soft rotation={[-0.1, 0, 0]} />
    <VehiclePart p={[0, 1.75, 0.504]} s={[0.6, 0.032, 0.016]} c="#58656a" surface="rubber" shadow={false} />
    <VehiclePart p={[0, 1.54, 0.526]} s={[0.6, 0.032, 0.016]} c="#58656a" surface="rubber" shadow={false} />
    <VehiclePart p={[0, 1.22, -0.69]} s={[0.71, 0.37, 0.27]} c={graphite} surface="metal" soft rotation={[0.12, 0, 0]} />
    <VehiclePart p={[0, 1.43, -0.64]} s={[0.36, 0.04, 0.17]} c="#6b8992" surface="glass" shadow={false} rotation={[0.12, 0, 0]} />
    <VehicleCylinder p={[0, 1.41, -0.5]} s={[0.075, 0.66, 0.075]} c={metal} surface="metal" rotation={[0.37, 0, 0]} />
    <VehicleTorus position={[0, 1.72, -0.38]} radius={0.235} tube={0.038} c={rubber} surface="rubber" rotation={[-1.2, 0, 0]} />
    <group position={[0, 1.72, -0.38]} rotation={[-1.2, 0, 0]}>
      <VehiclePart p={[0, 0, 0]} s={[0.39, 0.035, 0.035]} c={graphite} surface="metal" />
      <VehiclePart p={[0, -0.085, 0]} s={[0.035, 0.2, 0.035]} c={graphite} surface="metal" />
      <VehiclePart p={[0, 0, 0.015]} s={[0.09, 0.09, 0.04]} c={graphite} soft />
    </group>
    {[-0.2, 0.19].map((x) => <VehiclePart key={x} p={[x, 1.04, -0.47]} s={[0.16, 0.05, 0.22]} c={rubber} surface="rubber" rotation={[0.12, 0, 0]} />)}
    {[0.39, 0.52].map((x) => <group key={x}>
      <VehicleCylinder p={[x, 1.32, -0.19]} s={[0.032, 0.37, 0.032]} c={metal} surface="metal" rotation={[-0.2, 0, 0]} />
      <VehiclePart p={[x, 1.51, -0.23]} s={[0.065, 0.085, 0.07]} c={rubber} surface="rubber" soft />
    </group>)}
    {driver && <MiniVehicleDriver />}

    {/* A light, open overhead guard instead of a solid roof slab. */}
    {[-0.8, 0.8].map((x) => <group key={x}>
      <VehiclePart p={[x, 1.965, -0.75]} s={[0.11, 2, 0.11]} c={graphite} surface="metal" soft />
      <VehiclePart p={[x, 2.11, 1.04]} s={[0.11, 1.71, 0.11]} c={graphite} surface="metal" soft />
      <VehiclePart p={[x, 3.015, 0.15]} s={[0.15, 0.13, 2.17]} c={yellowLight} soft />
    </group>)}
    {[-0.88, 1.18].map((z) => <VehiclePart key={z} p={[0, 3.015, z]} s={[1.75, 0.13, 0.15]} c={yellowLight} soft />)}
    {[-0.32, 0.26, 0.84].map((z) => <VehiclePart key={z} p={[0, 3.005, z]} s={[1.53, 0.065, 0.075]} c={graphite} surface="metal" />)}
    <VehicleCylinder p={[0.67, 3.125, 0.94]} s={[0.19, 0.09, 0.19]} c={graphite} surface="metal" />
    <VehicleCylinder p={[0.67, 3.248, 0.94]} s={[0.145, 0.18, 0.145]} c="#d79c46" surface="light" />
    <VehicleCylinder p={[0.67, 3.346, 0.94]} s={[0.15, 0.025, 0.15]} c="#edc675" surface="light" />

    {/* Two mast rails leave the seat and steering wheel unobstructed. */}
    {[-0.6, 0.6].map((x) => <group key={x}>
      <VehiclePart p={[x, 1.69, -1.35]} s={[0.17, 2.74, 0.25]} c={graphite} surface="metal" />
      <VehiclePart p={[x, 1.7, -1.494]} s={[0.073, 2.62, 0.032]} c={metal} surface="metal" shadow={false} />
      <VehiclePart p={[x * 0.75, 1.61, -1.39]} s={[0.025, 2.39, 0.025]} c="#607079" surface="metal" shadow={false} />
    </group>)}
    <VehiclePart p={[0, 3.015, -1.35]} s={[1.46, 0.13, 0.25]} c={graphite} surface="metal" />
    <VehiclePart p={[0, 0.38, -1.35]} s={[1.46, 0.18, 0.25]} c={graphite} surface="metal" />
    <VehicleCylinder p={[0, 1.4, -1.24]} s={[0.14, 1.62, 0.14]} c={graphite} surface="metal" />
    <VehicleCylinder p={[0, 2.5, -1.24]} s={[0.066, 0.87, 0.066]} c="#a1adb1" surface="metal" />
    <group ref={liftGroup} position={[0, MathUtils.clamp(liftRef?.current ?? 0, 0, 1.4), 0]}>
      <VehiclePart p={[0, 0.65, -1.51]} s={[1.57, 0.24, 0.23]} c={metal} surface="metal" />
      {[-0.69, 0.69].map((x) => <VehiclePart key={x} p={[x, 1.0775, -1.57]} s={[0.065, 0.93, 0.065]} c={metal} surface="metal" />)}
      {[0.63, 1.525].map((y) => <VehiclePart key={y} p={[0, y, -1.57]} s={[1.45, 0.065, 0.065]} c={metal} surface="metal" />)}
      {[-0.35, 0, 0.35].map((x) => <VehiclePart key={x} p={[x, 1.0775, -1.57]} s={[0.045, 0.83, 0.045]} c={metal} surface="metal" />)}
      {[-0.46, 0.46].map((x) => <group key={x}>
      <VehiclePart p={[x, 0.335, -1.6]} s={[0.17, 0.51, 0.08]} c={metal} surface="metal" />
        <VehiclePart p={[x, 0.12, -2.255]} s={[0.17, 0.095, 1.46]} c={metal} surface="metal" soft />
        <VehiclePart p={[x, 0.174, -2.255]} s={[0.09, 0.012, 1.35]} c="#a6b0b2" surface="metal" shadow={false} />
      </group>)}
    </group>
  </group>;
}
