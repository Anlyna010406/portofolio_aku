"use client";

import { GlassNav, useRefraction } from "@zakisheriff/liquid-glass";
import { useEffect, useRef, useState } from "react";
import { CONTACT_ID, SECTIONS } from "@/lib/site";
import { CvButton } from "./cv-button";

/** Dari lebar ini ke bawah, tautannya pindah ke menu layar penuh. Sama dengan di globals.css. */
const NARROW = "(max-width: 900px)";

/** Navbar kaca: selebar isi halaman di paling atas, mengetat begitu halaman digulir. Tabnya bisa ditahan lalu
    digeser. Di layar sempit tautannya pindah ke menu layar penuh. */
export function SiteHeader() {
  const bar = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const links = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [light, setLight] = useState(false);
  const [current, setCurrent] = useState(SECTIONS[0].id);
  /** Tujuan tautan yang baru dipilih. Penandanya menunggu di sana, tidak mampir di tiap bagian yang dilewati. */
  const [chosen, setChosen] = useState("");
  const [tab, setTab] = useState(0);
  useRefraction(bar, { kind: "surface", strength: 1, bezel: 16, thickness: 22 });

  const active = chosen || current;
  const away = active === CONTACT_ID;
  const at = SECTIONS.findIndex(({ id }) => id === active);
  // Di Kontak tidak ada tab yang menyala, dan penandanya memudar di tempat terakhirnya.
  if (at >= 0 && at !== tab) setTab(at);

  useEffect(() => {
    // Permukaan Bulan dan fajar di ujung halaman terang; di atasnya kaca navbar ikut terang.
    const bright = [...document.querySelectorAll("[data-tone='light']")];
    const onScroll = () => {
      const { scrollHeight } = document.documentElement;
      const read = window.scrollY / Math.max(1, scrollHeight - window.innerHeight);
      if (progress.current) progress.current.style.scale = `${Math.min(1, read).toFixed(4)} 1`;
      setScrolled(window.scrollY > 8);
      if (!bar.current) return;
      const { top, height } = bar.current.getBoundingClientRect();
      const middle = top + height / 2;
      setLight(
        bright.some((area) => {
          const box = area.getBoundingClientRect();
          return box.top < middle && box.bottom > middle;
        }),
      );
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const spy = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) if (isIntersecting) setCurrent(target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const id of [...SECTIONS.map((section) => section.id), CONTACT_ID]) {
      const section = document.getElementById(id);
      if (section) spy.observe(section);
    }
    return () => spy.disconnect();
  }, []);

  useEffect(() => {
    if (!chosen) return;
    const arrive = () => setChosen("");
    // Batas waktu untuk browser tanpa `scrollend`, atau kalau halamannya memang sudah di sana.
    const timer = window.setTimeout(arrive, 2000);
    const events = ["scrollend", "wheel", "touchmove"] as const;
    for (const name of events) window.addEventListener(name, arrive, { passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const name of events) window.removeEventListener(name, arrive);
    };
  }, [chosen]);

  useEffect(() => {
    const narrow = window.matchMedia(NARROW);
    const close = () => setOpen(false);
    narrow.addEventListener("change", close);
    return () => narrow.removeEventListener("change", close);
  }, []);

  useEffect(() => {
    if (!open) return;
    // Di susunan halamannya tautan ada sebelum tombol menu, jadi tanpa ini Tab melewatinya.
    links.current?.querySelector("a")?.focus({ preventScroll: true });
    const onKey = ({ key }: KeyboardEvent) => {
      if (key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const go = (id: string) => {
    setOpen(false);
    setChosen(id);
  };

  return (
    <>
      <span ref={progress} className="scroll-progress" aria-hidden="true" />
      <header className={scrolled ? "site-header is-scrolled" : "site-header"}>
        <div
          ref={bar}
          className="nav-bar lg-glass lg-glass--host"
          data-light={(light && !open) || undefined}
        >
          <a className="nav-home" href="#home" aria-label="Annisa, ke beranda" onClick={() => go("home")}>
            Annisa
          </a>
          <nav id="main-nav" className={open ? "main-nav is-open" : "main-nav"} aria-label="Navigasi utama">
            {/* Tabnya tombol, jadi pilihannya diteruskan ke tautan yang sama di bawahnya. */}
            <GlassNav
              className={away ? "nav-track is-away" : "nav-track"}
              aria-label="Bagian halaman"
              items={SECTIONS}
              activeIndex={tab}
              onChange={(index) => links.current?.querySelectorAll("a")[index].click()}
            />
            <div ref={links} className="nav-links">
              {SECTIONS.map(({ id, label }) => (
                <a
                  key={id}
                  className="nav-link"
                  href={`#${id}`}
                  aria-current={active === id ? "true" : undefined}
                  onClick={() => go(id)}
                >
                  {label}
                </a>
              ))}
            </div>
            <CvButton />
          </nav>
          <button
            ref={toggle}
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="main-nav"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            onClick={() => setOpen(!open)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>
    </>
  );
}
