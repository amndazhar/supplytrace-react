import { useFrame } from "@react-three/fiber";
import { createContext, useContext, useRef, type MutableRefObject, type ReactNode } from "react";

interface PlaybackTime {
  elapsed: number;
  delta: number;
}

const PlaybackContext = createContext<MutableRefObject<PlaybackTime> | null>(null);

/** A stable simulation clock: speed edits preserve position and elapsed time. */
export function PlaybackClockProvider({ speed, paused, children }: {
  speed: number; paused: boolean; children: ReactNode;
}) {
  const clock = useRef<PlaybackTime>({ elapsed: 0, delta: 0 });
  useFrame((_, realDelta) => {
    // Clamp a resumed/background frame before scaling so 4x and 8x remain fast.
    clock.current.delta = paused ? 0 : Math.min(realDelta, 0.08) * speed;
    clock.current.elapsed += clock.current.delta;
  }, -3);
  return <PlaybackContext.Provider value={clock}>{children}</PlaybackContext.Provider>;
}

export function usePlaybackClock() {
  const clock = useContext(PlaybackContext);
  if (!clock) throw new Error("Animation must be inside PlaybackClockProvider");
  return clock;
}
