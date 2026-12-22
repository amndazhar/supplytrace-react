import { Text as DreiText } from "@react-three/drei";
import type { ComponentProps } from "react";

/**
 * Self-hosted fonts for 3D labels. Without an explicit font, troika resolves
 * glyphs from a public CDN at runtime, which suspends the whole canvas when
 * that CDN is slow or unreachable.
 */
export const SCENE_FONT_BOLD = "/fonts/manrope-latin-800-normal.woff";
export const SCENE_FONT_REGULAR = "/fonts/manrope-latin-600-normal.woff";

type Props = ComponentProps<typeof DreiText>;

export default function Text({ fontWeight, font, ...props }: Props) {
  const weight = typeof fontWeight === "number" ? fontWeight : fontWeight === "bold" ? 700 : 400;
  return <DreiText font={font ?? (weight >= 650 ? SCENE_FONT_BOLD : SCENE_FONT_REGULAR)} {...props} />;
}
