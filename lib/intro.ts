/* Pembuka (components/intro.tsx): Bima Sakti mengurai dari intinya, lalu kamera menukik ke tempat Matahari dan
   keluar di langit heronya. lib/boot.ts memutuskan apakah ia diputar, geraknya di globals.css, dan modul ini
   mengakhirinya. Selama pembuka tampil halaman di baliknya menyiapkan kanvas WebGL, dan itu menahan jalur utama
   sampai setengah detik lebih. Karena itu semua gerak pembuka hanya mengubah `transform` dan `opacity`. */

const wait = (ms: number) => new Promise<void>((next) => setTimeout(next, ms));
const gate = () => {
  let open = () => {};
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { open, opened };
};

/** Dari mulai mengurai sampai galaksinya utuh, ms. Saat dimuat ulang cukup sampai bentuknya terbaca. */
const ARRIVAL = { first: 1900, again: 800 };
/** Sesudah ini galaksinya tinggal berputar pelan. */
const UNWOUND = 1150;
/** Sejauh ini kameranya menukik waktu heronya mulai bergerak. */
const REVEAL_AT = 660;
/** Lama menukik seluruhnya, sama dengan `intro-fade` di globals.css. */
const EXIT = 1300;
/** Langitnya ditunggu paling lama segini. */
const PATIENCE = 5000;

const stage = gate();
const hero = gate();
const exit = gate();
let started = false;

/** Dipanggil lib/sky.ts begitu langitnya siap tampil, atau begitu jelas ia tidak akan ada. */
export const stageReady = stage.open;

/** Selesai begitu heronya boleh mulai bergerak. Tanpa pembuka, seketika. */
export const revealed = hero.opened;

/** Selesai begitu kartu grafisnya boleh menyusun shader. Di kunjungan pertama pekerjaan itu lama dan membekukan
    seluruh layar, jadi ditahan sampai galaksinya hampir diam. Sesudahnya browser menyimpan hasilnya. */
export async function unwound() {
  const intro = window.__intro;
  if (!intro?.first) return;
  const at = await intro.began;
  await Promise.race([wait(at + UNWOUND - performance.now()), exit.opened]);
}

export function playIntro() {
  // React menyalakan tiap efek dua kali selama pengembangan.
  if (started) return;
  started = true;
  const root = document.documentElement;
  const intro = window.__intro;
  if (!intro || !root.dataset.intro) return hero.open();
  intro.taken = true;

  const skips = new AbortController();
  const { signal } = skips;
  const leave = () => {
    if (signal.aborted) return;
    skips.abort();
    exit.open();
    root.dataset.intro = "leave";
    setTimeout(hero.open, REVEAL_AT);
    setTimeout(() => (root.dataset.intro = "done"), EXIT);
  };
  window.addEventListener("pointerdown", leave, { signal });
  window.addEventListener("wheel", leave, { signal, passive: true });
  window.addEventListener("keydown", ({ key }) => void (["Escape", "Tab"].includes(key) && leave()), { signal });

  const photo = document.querySelector<HTMLImageElement>(".hero-figure img");
  const ready = Promise.all([
    intro.began.then((at) => wait(at + (intro.first ? ARRIVAL.first : ARRIVAL.again) - performance.now())),
    stage.opened,
    photo?.decode().catch(() => {}),
  ]);
  void Promise.race([ready, wait(PATIENCE)]).then(leave);
}
