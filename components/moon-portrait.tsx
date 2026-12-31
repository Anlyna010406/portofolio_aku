"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { GLASS_ROOM, openGlass, type GlassLook } from "@/lib/glass";
import { ambient, isPlaying, lean, moveSpring, onPlaying, springAt, stirring, wakeUp } from "@/lib/motion";
import { paintImage } from "@/lib/paint";
import portrait from "@/public/assets/annisa2.jpeg";

/** Garis tengah foto dibagi lebar kotaknya. Sama dengan `.portrait-photo` di globals.css. */
const PHOTO = 0.64;

const LOOK: GlassLook = {
  shape: "ring",
  far: 0.9,
  milk: 0.16,
  pearl: 0.12,
  tint: [1, 0.84, 0.9],
  day: 1,
  globe: (PHOTO / 2) * GLASS_ROOM,
};

/** Foto bundar dengan cincin kaca setinggi pinggang, seperti planet. Sisi depannya selalu lewat di bawah
    wajah. Cincinnya bergoyang pelan seperti gasing, ikut miring ke arah kursor, dan berayun kalau diketuk. */
export function MoonPortrait() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = box.current;
    const photo = host?.querySelector<HTMLElement>(".portrait-photo");
    const page = document.getElementById("page");
    const layer = document.getElementById("planets");
    if (!host || !photo || !page || !layer) return;
    wakeUp();
    // Cincinnya sebuah planet juga, jadi tempatnya di lapisan planet.
    const canvas = document.createElement("canvas");
    canvas.className = "portrait-ring";
    // Kemiringan cincinnya menurut letak foto di layar, sebelum goyangannya ditambahkan.
    const rest = { open: -0.36, roll: -0.3 };
    const open = springAt(rest.open);
    const roll = springAt(rest.roll);

    const glass = openGlass(host, {
      paint(context, { width, height }) {
        canvas.style.width = canvas.style.height = `${width}px`;
        context.fillStyle = "#f8ebe6";
        context.fillRect(0, 0, width, height);
        const picture = host.querySelector("img");
        if (!picture) return;
        context.save();
        context.beginPath();
        context.arc(width / 2, height / 2, (width * PHOTO) / 2, 0, Math.PI * 2);
        context.clip();
        paintImage(context, picture, host.getBoundingClientRect());
        context.restore();
      },
      step(dt, stage) {
        const { pace, time } = ambient;
        open.to = rest.open + 0.07 * Math.sin(time * 0.52) * pace + lean.y.at * 0.1;
        roll.to = rest.roll + 0.1 * Math.cos(time * 0.52) * pace + lean.x.at * 0.13;
        const opening = moveSpring(open, dt, 0.7, 0.5);
        const rolling = moveSpring(roll, dt, 0.7, 0.4);
        const at = host.getBoundingClientRect();
        const from = layer.getBoundingClientRect();
        canvas.style.translate = `${(at.left - from.left).toFixed(1)}px ${(at.top - from.top).toFixed(1)}px`;
        photo.style.transform =
          `perspective(900px) rotateX(${(lean.y.at * -0.06).toFixed(4)}rad) ` +
          `rotateY(${(lean.x.at * 0.09).toFixed(4)}rad)`;
        stage.draw(canvas, LOOK, {
          x: stage.width / 2,
          y: stage.height / 2,
          size: stage.width,
          turn: [open.at, 0, roll.at],
        });
        return opening || rolling || stirring();
      },
    });
    if (!glass) return;
    layer.append(canvas);
    // Menyaring proyek menggeser bagian ini tanpa mengubah ukurannya.
    const shifts = new ResizeObserver(glass.wake);
    shifts.observe(page);

    const onScroll = () => {
      if (!isPlaying()) return;
      const view = window.innerHeight;
      const { top, height } = host.getBoundingClientRect();
      if (top > view || top + height < 0) return;
      const way = 1 - (top + height / 2) / view;
      rest.open = -0.62 + 0.26 * way;
      rest.roll = -0.38 + 0.2 * way;
      glass.wake();
    };
    const onClick = ({ clientX }: MouseEvent) => {
      const { left, width } = host.getBoundingClientRect();
      open.speed -= 2.4;
      roll.speed += clientX < left + width / 2 ? 4.2 : -4.2;
      glass.wake();
    };
    const unwatch = onPlaying(glass.wake);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    host.addEventListener("click", onClick);
    return () => {
      glass.destroy();
      canvas.remove();
      shifts.disconnect();
      unwatch();
      window.removeEventListener("scroll", onScroll);
      host.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <div ref={box} className="portrait">
      <div className="portrait-photo">
        <Image
          src={portrait}
          alt="Annisa di depan bunga bougenvil yang sedang mekar"
          sizes="(max-width: 760px) 60vw, 400px"
        />
      </div>
    </div>
  );
}
