"use client";

import { useEffect, useRef } from "react";
import { openGlass } from "@/lib/glass";
import { EARTH, EARTH_GLASS, EVERY, LINES, VENUS, VENUS_GLASS } from "@/lib/rose";

/** Letak planet pada hari ke-`day`, dalam lebar kotaknya. Hari pertama tepat di atas. */
const place = ({ year, reach }: typeof EARTH, day: number) => {
  const angle = (day / year) * Math.PI * 2;
  return { x: 0.5 - reach * Math.sin(angle), y: 0.5 - reach * Math.cos(angle) };
};

/** Gambar diam bunga Venus. Begitu langitnya hidup, lib/rose.ts menggambar bunga tiga dimensinya di tempat
    yang sama dan yang ini disembunyikan. */
export function VenusRose() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = box.current;
    if (!host) return;
    const root = document.documentElement;
    const [lines, earth, venus] = host.querySelectorAll("canvas");
    const ink = lines.getContext("2d")!;
    let width = 0;

    const trace = (size: number) => {
      if (size === width) return;
      width = size;
      const density = Math.min(window.devicePixelRatio, 2);
      lines.width = lines.height = Math.round(size * density);
      ink.setTransform(density * size, 0, 0, density * size, 0, 0);
      ink.lineWidth = Math.max(0.7, size / 800) / size;
      for (let i = 0; i < LINES; i++) {
        const from = place(EARTH, i * EVERY);
        const to = place(VENUS, i * EVERY);
        const tone = ink.createLinearGradient(from.x, from.y, to.x, to.y);
        tone.addColorStop(0, "rgb(159 190 226 / 0.3)");
        tone.addColorStop(1, "rgb(250 188 204 / 0.52)");
        ink.strokeStyle = tone;
        ink.beginPath();
        ink.moveTo(from.x, from.y);
        ink.lineTo(to.x, to.y);
        ink.stroke();
      }
    };

    const glass = openGlass(host, {
      paint(context, stage) {
        trace(stage.width);
        context.fillStyle = "#1a2550";
        context.fillRect(0, 0, stage.width, stage.height);
        context.drawImage(lines, 0, 0, stage.width, stage.height);
      },
      step(_, stage) {
        if (root.dataset.sky === "live") return false;
        for (const [canvas, planet, look] of [
          [earth, EARTH, EARTH_GLASS],
          [venus, VENUS, VENUS_GLASS],
        ] as const) {
          const size = canvas.offsetWidth;
          const { x, y } = place(planet, 0);
          const at = { x: x * stage.width, y: y * stage.width };
          canvas.style.translate = `${at.x - size / 2}px ${at.y - size / 2}px`;
          stage.draw(canvas, look, { ...at, size });
        }
        return false;
      },
    });
    if (glass) {
      // Kedua planetnya hanya dibutuhkan selama langitnya tidak hidup, dan langit itu bisa padam di tengah jalan.
      const swaps = new MutationObserver(glass.wake);
      swaps.observe(root, { attributeFilter: ["data-sky"] });
      return () => {
        swaps.disconnect();
        glass.destroy();
      };
    }

    // Tanpa WebGL bunganya tetap ada, hanya kedua planet kacanya yang tidak.
    earth.hidden = venus.hidden = true;
    const resizes = new ResizeObserver(() => trace(host.clientWidth));
    resizes.observe(host);
    return () => resizes.disconnect();
  }, []);

  return (
    <figure className="venus">
      <div ref={box} className="venus-rose" aria-hidden="true">
        <canvas className="venus-lines" />
        <canvas className="venus-planet venus-earth" />
        <canvas className="venus-planet" />
      </div>
      <figcaption>
        Garis antara Bumi dan Venus, digambar tiap lima hari selama delapan
        tahun, menutup jadi bunga berkelopak lima.{" "}
        <span className="when-live">Tarik bunganya: kedalamannya adalah waktu.</span>
      </figcaption>
    </figure>
  );
}
