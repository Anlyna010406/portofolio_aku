"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import { halt, isPlaying, onPlaying, run, wakeUp } from "@/lib/motion";

/** Tombol yang menggulir lewat browser. Tab termasuk, karena fokusnya bisa jatuh di luar layar. */
const SCROLL_KEYS = [" ", "Tab", "Home", "End", "PageUp", "PageDown", "ArrowUp", "ArrowDown"];

/** Menyalakan Lenis dan mengembalikan fungsi untuk mematikannya. */
function glide() {
  /** Sampai kapan rodanya diserahkan ke browser. */
  let yielding = 0;
  const lenis: Lenis = new Lenis({
    // Separuh jaraknya ditempuh dalam 0,15 detik, sisanya melambat sampai berhenti.
    lerp: 0.08,
    anchors: true,
    // Selama browser menggulir sendiri, misalnya karena tombol End, rodanya ikut browser.
    virtualScroll: () => lenis.isScrolling !== "native" && performance.now() > yielding,
  });
  // Loopnya tidur selama halamannya diam, jadi Lenis memakai jam yang hanya maju bersama loop itu.
  let time = 0;
  /** Letak halaman yang ditinggalkan bingkai sebelumnya, selama Lenis meluncur. */
  let left: number | null = null;
  const step = (dt: number) => {
    // Halamannya sudah digeser yang lain, misalnya tombol End yang baru sempat dikerjakan browser sekarang.
    if (left !== null && lenis.isScrolling === "smooth" && Math.abs(window.scrollY - left) > 1) giveWay();
    lenis.raf((time += dt * 1000));
    const gliding = lenis.isScrolling === "smooth";
    left = gliding ? window.scrollY : null;
    return gliding;
  };
  const wake = () => run(step, true);
  lenis.on("virtual-scroll", wake);

  /* Papan ketik, batang gulir, dan tombol Kembali digulir browser. Luncuran yang belum selesai akan menarik
     halamannya kembali, jadi Lenis berhenti dulu. */
  const giveWay = () => {
    lenis.reset();
    // Guliran browsernya baru mulai beberapa bingkai lagi, di perangkat yang sedang sibuk bisa setengah detik.
    // Kalau tombolnya ternyata tidak menggulir apa-apa, rodanya diambil lagi sesudah satu detik.
    yielding = performance.now() + 1000;
  };
  lenis.on("scroll", () => {
    // Sudah mulai: sejak ini `isScrolling` yang menjaganya. Tanpa jarak, itu hanya sisa luncuran Lenis sendiri.
    if (lenis.isScrolling === "native" && lenis.velocity) yielding = 0;
  });
  const listening = new AbortController();
  const early = { signal: listening.signal, capture: true };
  const onKey = ({ key }: KeyboardEvent) => {
    if (SCROLL_KEYS.includes(key)) giveWay();
  };
  // Navigation API belum ada di tipe bawaan TypeScript 5.9.
  const onNavigate = (event: Event & { navigationType?: string }) => {
    if (event.navigationType === "traverse") giveWay();
  };
  const { navigation } = window as Window & { navigation?: EventTarget };
  window.addEventListener("click", wake, { signal: listening.signal });
  window.addEventListener("keydown", onKey, early);
  window.addEventListener("pointerdown", () => lenis.reset(), early);
  navigation?.addEventListener("navigate", onNavigate, early);

  return () => {
    listening.abort();
    halt(step);
    lenis.destroy();
  };
}

/** Guliran halus untuk roda mouse dan tautan di dalam halaman. Jari memakai guliran bawaan perangkatnya, begitu
    juga semuanya selama geraknya dijeda. */
export function SmoothScroll() {
  useEffect(() => {
    const mouse = window.matchMedia("(any-pointer: fine)");
    let stop: (() => void) | null = null;
    const update = () => {
      const wanted = isPlaying() && mouse.matches;
      if (wanted === Boolean(stop)) return;
      stop?.();
      stop = wanted ? glide() : null;
    };
    wakeUp();
    update();
    const unwatch = onPlaying(update);
    mouse.addEventListener("change", update);
    return () => {
      unwatch();
      mouse.removeEventListener("change", update);
      stop?.();
    };
  }, []);

  return null;
}
