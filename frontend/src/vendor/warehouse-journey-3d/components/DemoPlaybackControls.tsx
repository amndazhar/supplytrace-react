import { Gauge, Pause, Play, Sparkles } from "lucide-react";
import styles from "./DemoPlaybackControls.module.css";
import type { Quality } from "./WarehouseScene";

export type DemoPlaybackControlsProps = {
  speed: number;
  paused: boolean;
  mode: "exterior" | "interior";
  quality: Quality;
  onSpeedChange: (speed: number) => void;
  onPausedChange: (paused: boolean) => void;
  onQualityChange: (quality: Quality) => void;
};

const speeds = [1, 2, 4, 8];

export default function DemoPlaybackControls({
  speed,
  paused,
  mode,
  quality,
  onSpeedChange,
  onPausedChange,
  onQualityChange,
}: DemoPlaybackControlsProps) {
  const duration = Math.round((mode === "exterior" ? 180 : 37.4) / speed);
  const sequence = mode === "exterior" ? "campus loop" : "journey";

  return (
    <section className={styles.panel} data-mode={mode} aria-label="Animation playback">
      <div className={styles.header}>
        <span className={styles.label}><Gauge size={13} aria-hidden="true" /> Playback</span>
        <button
          className={styles.pause}
          type="button"
          data-paused={paused}
          onClick={() => onPausedChange(!paused)}
          aria-label={paused ? "Resume animation" : "Pause animation"}
          title={paused ? "Resume all animations (Space)" : "Pause all animations (Space)"}
        >
          {paused ? <Play size={11} fill="currentColor" aria-hidden="true" /> : <Pause size={11} fill="currentColor" aria-hidden="true" />}
          {paused ? "Resume" : "Pause"}
        </button>
      </div>
      <div className={styles.speeds} role="group" aria-label="Animation speed" style={{ ["--index" as string]: speeds.indexOf(speed) }}>
        <span className={styles.thumb} aria-hidden="true" />
        {speeds.map((value) => (
          <button
            key={value}
            type="button"
            aria-label={`${value}x animation speed`}
            aria-pressed={speed === value}
            onClick={() => onSpeedChange(value)}
          >
            {value}<span aria-hidden="true">×</span>
          </button>
        ))}
      </div>
      <div className={styles.footer}>
        <p className={styles.duration} title={`Estimated ${sequence} duration at ${speed}x speed: ${duration} seconds`}>
          <span className={`${styles.dot} ${paused ? styles.paused : ""}`} aria-hidden="true" />
          <span>{paused ? `Paused · ≈ ${duration}s at ${speed}×` : `≈ ${duration}s ${sequence}`}</span>
        </p>
        <button
          type="button"
          className={styles.quality}
          data-quality={quality}
          onClick={() => onQualityChange(quality === "high" ? "balanced" : "high")}
          title={quality === "high" ? "High quality: ambient occlusion and fine shadows. Click for balanced performance." : "Balanced: faster rendering. Click for high quality."}
        >
          <Sparkles size={11} aria-hidden="true" /> {quality === "high" ? "High" : "Balanced"}
        </button>
      </div>
    </section>
  );
}
