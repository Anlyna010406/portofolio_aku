"use client";

import { useEffect } from "react";

/** Paket kaca menahan sentuhan yang dimulai di atas tombol, tab, atau filternya, sehingga halaman macet saat
    digeser dari sana. Bersama `touch-action: pan-y` di globals.css, ini mengembalikan scroll vertikal; tap dan
    geser mendatar tetap miliknya. */
export function GlassTouchScroll() {
  useEffect(() => {
    const keepScrolling = (event: TouchEvent) => {
      if ((event.target as Element | null)?.closest?.(".lg-button, .lg-track"))
        event.stopPropagation();
    };
    document.addEventListener("touchmove", keepScrolling, {
      capture: true,
      passive: true,
    });
    return () =>
      document.removeEventListener("touchmove", keepScrolling, { capture: true });
  }, []);

  return null;
}
