"use client";

import { useState, useSyncExternalStore, type CSSProperties, type MouseEvent } from "react";
import { isPlaying, onPlaying, prefersReducedMotion } from "@/lib/motion";
import { CV_PATH } from "@/lib/site";
import { Arrow } from "./icons";

/** Tombolnya memantul seperti jeli. */
const HOP = {
  transform: ["none", "scale(1.07, 0.86)", "scale(0.96, 1.07)", "scale(1.02, 0.98)", "none"],
  offset: [0, 0.25, 0.55, 0.8, 1],
};

/** Klik beruntun menjatuhkannya bersebelahan, tidak bertumpuk. */
const SIDES = ["0px", "-40px", "40px"];

/** Selembar CV kecil berwajah. */
const Paper = () => (
  <>
    <path className="cv-limb" d="M21 62v3M27 62v3" />
    <path className="cv-limb cv-arms" d="M16.5 49 14 40M31.5 49 34 40" />
    <path className="cv-paper" d="M18 39.5h9l5 5V60a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 16 60V41.5a2 2 0 0 1 2-2z" />
    <path className="cv-fold" d="M27 39.5v3a2 2 0 0 0 2 2h3z" />
    <g className="cv-eyes">
      <circle cx="20.6" cy="51" r="1.3" />
      <circle cx="27.4" cy="51" r="1.3" />
    </g>
    <path className="cv-blush" d="M18.3 54h1.8M27.9 54h1.8" />
    <circle className="cv-gasp" cx="24" cy="55.2" r="1.5" />
    <path className="cv-smile" d="M21.7 54.3q2.3 2.9 4.6 0" />
  </>
);

/** Tombol unduh CV. Penghuninya selembar CV kecil yang sesekali melompat. Waktu diklik, ia terjun keluar dengan
    payung: kaget waktu terjatuh, lalu tersenyum begitu payungnya terbuka. */
export function CvButton() {
  const lively = useSyncExternalStore(onPlaying, isPlaying, () => false);
  const [count, setCount] = useState(0);
  const [falling, setFalling] = useState<number[]>([]);
  const sent = count ? " is-sent" : "";

  // Terjunnya jawaban atas klik, jadi tetap ada walaupun gerak latarnya sedang dijeda.
  const drop = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    if (prefersReducedMotion()) return;
    currentTarget.animate(HOP, { duration: 550, easing: "ease-out" });
    setCount(count + 1);
    setFalling([...falling, count + 1]);
  };

  return (
    <a
      className={lively ? "nav-cv is-lively" : "nav-cv"}
      href={CV_PATH}
      download
      aria-label="Unduh CV"
      title="Unduh CV"
      onClick={drop}
    >
      <span className="cv-seat" aria-hidden="true">
        <span key={count} className={`cv-buddy${sent}`}>
          <svg viewBox="13 37 22 29">
            <Paper />
          </svg>
        </span>
        {falling.map((id) => (
          <span
            key={id}
            className="cv-drop"
            style={{ "--side": SIDES[(id - 1) % 3] } as CSSProperties}
            onAnimationEnd={({ target, currentTarget }) => {
              // Gerak bagian-bagiannya juga sampai ke sini. Yang ditunggu jatuhnya sendiri.
              if (target === currentTarget) setFalling((all) => all.filter((other) => other !== id));
            }}
          >
            <svg viewBox="0 0 48 66">
              <g className="cv-chute">
                <path className="cv-canopy" d="M3 21C3 9 12 2 24 2s21 7 21 19c-3.5-2.7-7.5-2.7-11 0-3-2.7-7-2.7-10 0-3-2.7-7-2.7-10 0-3.5-2.7-7.5-2.7-11 0z" />
                <path className="cv-gore" d="M14 21C14 10 18 2 24 2s10 8 10 19c-3-2.7-7-2.7-10 0-3-2.7-7-2.7-10 0z" />
                <path className="cv-line" d="M3.5 21 14 40M14 21v19M34 21v19M44.5 21 34 40" />
              </g>
              <Paper />
            </svg>
          </span>
        ))}
      </span>
      CV
      <span key={count} className={`cv-sign${sent}`} aria-hidden="true">
        <Arrow />
        <svg className="cv-heart" viewBox="0 0 16 15">
          <path d="M8 14C3.5 10.7 1 8.2 1 5.1 1 2.9 2.7 1.3 4.7 1.3c1.3 0 2.5.7 3.3 1.9.8-1.2 2-1.9 3.3-1.9 2 0 3.7 1.6 3.7 3.8 0 3.1-2.5 5.6-7 8.9z" />
        </svg>
      </span>
    </a>
  );
}
