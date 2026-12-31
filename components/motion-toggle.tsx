"use client";

import { useSyncExternalStore } from "react";
import { isPlaying, onPlaying, setPlaying } from "@/lib/motion";

/** Menjeda atau memutar semua yang bergerak sendiri. Baru ada setelah geraknya bisa dikendalikan, jadi tanpa
    JavaScript tidak ada tombol mati. */
export function MotionToggle() {
  const playing = useSyncExternalStore<boolean | null>(onPlaying, isPlaying, () => null);
  if (playing === null) return null;
  const label = playing ? "Jeda gerak" : "Putar gerak";
  return (
    <button
      className="motion-toggle"
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setPlaying(!playing)}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d={playing ? "M6.8 5v10M13.2 5v10" : "M7 4.8v10.4L15.4 10z"} />
      </svg>
    </button>
  );
}
