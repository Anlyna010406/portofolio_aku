"use client";

import { useEffect, useRef } from "react";
import { stageReady } from "@/lib/intro";
import { isPlaying, onPlaying, wakeUp } from "@/lib/motion";
import { openSky } from "@/lib/sky";

/** Kanvas langit di belakang seluruh halaman. Selama belum siap, atau kalau geraknya dimatikan sejak awal,
    yang terlihat adalah gambar langit diamnya. */
export function LivingSky() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sign = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    let close: (() => void) | null = null;
    const open = () => {
      if (close || !isPlaying() || !canvas.current || !sign.current) return;
      close = openSky(canvas.current, sign.current, (live) => {
        if (live) root.dataset.sky = "live";
        else delete root.dataset.sky;
      });
      // Tanpa WebGL 2 tidak ada yang perlu ditunggu.
      if (!close) stageReady();
    };
    wakeUp();
    open();
    const unwatch = onPlaying(open);
    return () => {
      unwatch();
      close?.();
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} id="sky" className="sky" aria-hidden="true" />
      <div ref={sign} className="sky-sign" aria-hidden="true">
        <strong />
        <span />
      </div>
    </>
  );
}
