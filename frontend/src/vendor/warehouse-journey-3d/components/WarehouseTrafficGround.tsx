import { Line } from "@react-three/drei";
import Text from "./SceneText";

const NO_RAYCAST = () => null;

/** Road paint indicates lane direction, independently of vehicle highlights. */
export default function WarehouseTrafficGround({ active }: { active: boolean }) {
  return <group visible={active}>
    <mesh position={[0, 0.065, 43]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
      <planeGeometry args={[148, 0.26]} />
      <meshBasicMaterial color="#9ab5e0" toneMapped={false} />
    </mesh>
    <mesh position={[0, 0.064, 37]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
      <planeGeometry args={[148, 0.37]} />
      <meshBasicMaterial color="#97b2df" toneMapped={false} />
    </mesh>
    {[-64, -52, -40, -28, -16, -4, 8, 20, 32, 44, 56, 68].map((x) => <Line key={x}
      points={[[x - 0.3, 0.08, 43.24], [x + 0.16, 0.08, 43], [x - 0.3, 0.08, 42.76]]}
      color="#ffffff" lineWidth={1.8} raycast={NO_RAYCAST} />)}
    {[-4, 4].map((x) => <group key={x}>
      <Text position={[x, 0.085, 26.1]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.55}
        color="#557eae" fontWeight={700} raycast={NO_RAYCAST}>{x < 0 ? "IN" : "OUT"}</Text>
      <Line points={x < 0 ? [[x - 0.3, 0.08, 24.5], [x, 0.08, 23.95], [x + 0.3, 0.08, 24.5]]
        : [[x - 0.3, 0.08, 28.1], [x, 0.08, 28.65], [x + 0.3, 0.08, 28.1]]}
        color="#5b86c5" lineWidth={2.3} raycast={NO_RAYCAST} />
    </group>)}
  </group>;
}
