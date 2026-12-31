"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { isPlaying, wakeUp } from "@/lib/motion";

/** Rasi pengalamannya. Di langit yang hidup ia digambar sebagai manik di benang (lib/thread.ts). Selama langitnya
    belum siap, atau di browser tanpa WebGL 2, garis HTML-nya menyambung satu per satu begitu tiap pengalaman masuk
    layar. Tanpa JavaScript, atau kalau geraknya dimatikan, rasinya sudah tersambung sejak awal. */
export function Constellation({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = box.current;
    wakeUp();
    if (!root || !isPlaying()) return;
    const entries = root.querySelectorAll("li");
    const views = new IntersectionObserver(
      (changes) => {
        for (const { target, isIntersecting } of changes) {
          if (!isIntersecting) continue;
          target.toggleAttribute("data-seen", true);
          views.unobserve(target);
        }
      },
      { rootMargin: "0px 0px -22% 0px" },
    );
    root.toggleAttribute("data-waiting", true);
    for (const entry of entries) views.observe(entry);
    return () => views.disconnect();
  }, []);

  return (
    <div ref={box} className="constellation">
      {children}
    </div>
  );
}
