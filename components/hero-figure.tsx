"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { floatOn, hover, leap } from "@/lib/hover";
import { ambient, halt, isPlaying, lean, onPlaying, run, wakeUp } from "@/lib/motion";
import cutout from "@/public/assets/annisa2.jpeg";

/** Annisa melayang di depan Bima Sakti: naik turun pelan, sedikit menoleh ke arah kursor, dan melompat kecil
    kalau diketuk. */
export function HeroFigure() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const figure = box.current;
    const hero = figure?.closest<HTMLElement>(".hero");
    if (!figure || !hero) return;
    wakeUp();
    let inView = true;
    let tall = 0;
    let long = 1;

    const step = (dt: number) => {
      if (!inView || !tall) return false;
      const gone = Math.min(1, window.scrollY / long);
      const moving = floatOn(dt, tall, gone * ambient.pace);
      const { x, y, roll } = hover;
      const [turn, nod] = [lean.x.at * 0.085, lean.y.at * -0.05];
      figure.style.transform =
        `perspective(1200px) translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) ` +
        `rotateX(${nod.toFixed(4)}rad) rotateY(${turn.toFixed(4)}rad) rotate(${roll.toFixed(4)}rad)`;
      return moving;
    };
    const wake = () => run(step);

    const resizes = new ResizeObserver(() => {
      tall = figure.offsetHeight;
      long = hero.offsetHeight;
      wake();
    });
    resizes.observe(figure);
    resizes.observe(hero);
    const views = new IntersectionObserver(([{ isIntersecting }]) => {
      inView = isIntersecting;
      if (inView) wake();
    });
    views.observe(hero);
    const unwatch = onPlaying(wake);
    const onClick = ({ clientX }: MouseEvent) => {
      const { left, width } = figure.getBoundingClientRect();
      leap(clientX < left + width / 2 ? -1 : 1);
      wake();
    };
    const onScroll = () => void (inView && isPlaying() && wake());
    figure.addEventListener("click", onClick);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      halt(step);
      resizes.disconnect();
      views.disconnect();
      unwatch();
      figure.removeEventListener("click", onClick);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div className="hero-figure" style={{ translate: "48px 0" }}>
      <div ref={box} className="hero-float">
        <Image
          src={cutout}
          alt="Annisa tersenyum sambil melompat kecil, mengenakan hijab putih, kemeja denim, dan celana krem"
          sizes="(max-width: 760px) 80vw, 600px"
          loading="eager"
          fetchPriority="high"
          draggable={false}
        />
      </div>
    </div>
  );
}
