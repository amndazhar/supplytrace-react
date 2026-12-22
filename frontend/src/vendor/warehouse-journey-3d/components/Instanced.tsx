import { useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, InstancedMesh,
  MeshStandardMaterial, Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Vec3 } from "@/data/warehouse";

/** One instanced draw call for many static parts that share a shape. */
export type InstancePart = { p: Vec3; s: Vec3; c: string; r?: Vec3 };

export const GEOMETRY = {
  box: new BoxGeometry(1, 1, 1),
  soft: new RoundedBoxGeometry(1, 1, 1, 2, 0.06),
  cylinder: new CylinderGeometry(0.5, 0.5, 1, 14),
  crown: new IcosahedronGeometry(1, 0),
} satisfies Record<string, BufferGeometry>;

const NO_RAYCAST = () => null;
const scratch = new Object3D();
const tint = new Color();

export function Instances({
  parts, shape = "box", castShadow = true, receiveShadow = true, roughness = 0.82, metalness = 0.04,
  emissive, emissiveIntensity = 0, transparent = false, opacity = 1, interactive = false,
}: {
  parts: InstancePart[];
  shape?: keyof typeof GEOMETRY;
  castShadow?: boolean;
  receiveShadow?: boolean;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  /** Instanced decor is ignored by pointer picking unless requested. */
  interactive?: boolean;
}) {
  const mesh = useRef<InstancedMesh>(null);
  // Each instance group owns its material so fading shells never leak into
  // shared materials used elsewhere in the scene.
  const material = useMemo(() => new MeshStandardMaterial({
    color: "#ffffff", roughness, metalness, transparent, opacity,
    emissive: emissive ?? "#000000", emissiveIntensity,
  }), [roughness, metalness, transparent, opacity, emissive, emissiveIntensity]);
  material.userData.baseOpacity = opacity;
  useLayoutEffect(() => () => material.dispose(), [material]);

  useLayoutEffect(() => {
    const target = mesh.current;
    if (!target) return;
    parts.forEach((part, index) => {
      scratch.position.set(...part.p);
      scratch.scale.set(...part.s);
      if (part.r) scratch.rotation.set(...part.r);
      else scratch.rotation.set(0, 0, 0);
      scratch.updateMatrix();
      target.setMatrixAt(index, scratch.matrix);
      target.setColorAt(index, tint.set(part.c));
    });
    target.count = parts.length;
    target.instanceMatrix.needsUpdate = true;
    if (target.instanceColor) target.instanceColor.needsUpdate = true;
    target.computeBoundingSphere();
  }, [parts]);

  if (!parts.length) return null;
  return <instancedMesh
    ref={mesh}
    args={[GEOMETRY[shape], material, parts.length]}
    castShadow={castShadow}
    receiveShadow={receiveShadow}
    raycast={interactive ? undefined : NO_RAYCAST}
    frustumCulled={false}
    dispose={null}
  />;
}

/** Collects parts in a builder style, keeping layout code compact and readable. */
export class PartList {
  readonly items: InstancePart[] = [];
  add(p: Vec3, s: Vec3, c: string, r?: Vec3) {
    this.items.push({ p, s, c, r });
    return this;
  }
}
