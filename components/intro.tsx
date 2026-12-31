"use client";

import { useEffect } from "react";
import { playIntro } from "@/lib/intro";

/** Pembuka di atas halamannya: Bima Sakti dilihat dari luar. Galaksinya satu gambar yang dipotong jadi enam
    piringan bertumpuk, supaya intinya bisa berputar lebih cepat daripada tepinya. Hanya hiasan, jadi dilewati
    pembaca layar. */
export function Intro() {
  useEffect(playIntro, []);
  return (
    <div className="intro" aria-hidden="true" data-lenis-prevent>
      <div className="intro-stars" />
      <div className="intro-stars" />
      <div className="intro-camera">
        <div className="intro-disc">
          <div className="intro-turn">
            <div className="intro-galaxy">
              {[1, 0.78, 0.61, 0.46, 0.33, 0.21].map((reach, i) => (
                <span key={reach} style={{ "--reach": reach, "--deep": i } as React.CSSProperties} />
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="intro-core" />
      <p className="intro-meta">
        <span>
          <span>Annisa Illiyina</span>
        </span>
        <span>
          <span>Portofolio</span>
        </span>
      </p>
    </div>
  );
}
