/* Yang harus sudah diputuskan sebelum halamannya tergambar. app/layout.tsx menaruhnya di <head> sebagai skrip,
   jadi isi `boot` harus berdiri sendiri: tidak boleh memakai apa pun dari luar dirinya. */

/** Bima Sakti dari luar, untuk pembuka. */
const GALAXY = "/assets/langit/galaksi.webp";

/** Bahan langit di lib/sky.ts. Diunduh lebih dulu, supaya langitnya tidak menunggu sampai kodenya jalan. */
export const SKY_FILES = {
  stars: "/assets/langit/bintang.bin",
  figures: "/assets/langit/rasi.json",
  wide: { silk: "/assets/langit/sutra.webp", flow: "/assets/langit/arus.webp" },
  phone: { silk: "/assets/langit/sutra-ponsel.webp", flow: "/assets/langit/arus-ponsel.webp" },
};

declare global {
  interface Window {
    __intro?: {
      /** Pembuka pertama di tab ini. Sesudahnya, misalnya waktu dimuat ulang, cukup sepanjang pemuatannya. */
      first: boolean;
      /** Kapan galaksinya mulai mengurai, menurut `performance.now()`. */
      began: Promise<number>;
      /** lib/intro.ts sudah memegangnya. */
      taken: boolean;
    };
  }
}

function boot(galaxy: string, files: typeof SKY_FILES) {
  const root = document.documentElement;
  const matches = (query: string) => window.matchMedia(query).matches;
  try {
    // Sama dengan `wakeUp` di lib/motion.ts.
    const kept = localStorage.getItem("gerak");
    const calm = matches("(prefers-reduced-motion: reduce)");
    if (kept ? kept !== "jalan" : calm) return;
    const { silk, flow } = matches("(max-width: 760px)") ? files.phone : files.wide;
    for (const href of [files.stars, files.figures, silk, flow]) {
      const link = document.createElement("link");
      Object.assign(link, { rel: "preload", as: "fetch", crossOrigin: "anonymous", href });
      document.head.append(link);
    }

    // Tautan ke satu bagian halaman langsung menuju bagian itu.
    if (calm || location.hash) return;
    const first = !sessionStorage.getItem("pembuka");
    sessionStorage.setItem("pembuka", "sudah");
    root.dataset.intro = "wait";
    const image = new Image();
    image.src = galaxy;
    const frame = () => new Promise((next) => requestAnimationFrame(next));
    // Dua bingkai sesudah gambarnya siap, galaksinya sudah terlukis dan awal geraknya tidak terlewat.
    const painted = image.decode().catch(() => {}).then(frame).then(frame);
    const began = Promise.race([
      painted,
      new Promise((next) => setTimeout(next, 3000)),
    ]).then(() => {
      if (root.dataset.intro === "wait") root.dataset.intro = "go";
      return performance.now();
    });
    const intro = (window.__intro = { first, began, taken: false });
    // Kode halamannya gagal dimuat: jangan sampai isinya tertutup terus.
    setTimeout(() => {
      if (!intro.taken) delete root.dataset.intro;
    }, 6000);
  } catch {
    // Penyimpanan diblokir: halamannya dibuka tanpa pembuka.
  }
}

export const BOOT = `(${boot})(${JSON.stringify(GALAXY)},${JSON.stringify(SKY_FILES)})`;
