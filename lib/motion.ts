/* Satu loop animasi untuk seluruh halaman. Loop hidup selama ada yang masih bergerak, dan dibangunkan oleh
   scroll, pointer, atau perubahan ukuran. */

/** Memajukan gerak sejauh `dt` detik. Mengembalikan true selama belum sampai tujuan. */
export type Step = (dt: number) => boolean;

/** Yang menggeser halamannya. Dimajukan paling dulu, supaya semua gerak lain membaca letak halaman yang akan
    terlihat, bukan letaknya satu bingkai yang lalu. */
const leads = new Set<Step>();
const steps = new Set<Step>();
let frame = 0;
let last = 0;
let rushing = 0;

/** Gerak yang jalan sendiri: sutra mengalir, planet berputar. `pace` meluncur antara 1 (jalan) dan 0 (dijeda),
    `time` hanya maju selama jalan. Semua gerak yang tidak diminta pengunjung dikalikan `pace`. */
export const ambient = { pace: 0, time: 0 };

/** Arah pandang, -1 sampai 1: dari letak kursor, atau dari kemiringan ponsel. Dipakai semua lapisan supaya
    kedalamannya bergeser bersama. */
export const lean = { x: springAt(0), y: springAt(0) };

/** Masih ada gerak latar yang belum sampai diam: jalannya sendiri, atau arah pandangnya. */
export const stirring = () => ambient.pace > 0 || lean.x.speed !== 0 || lean.y.speed !== 0;

/** Perangkat yang tidak mengejar 30 gambar per detik mendapat gambar beresolusi lebih rendah. */
export const budget = { quality: 1 };
let slow = 0;
let began = 0;

function keepPace(gap: number, now: number) {
  // Awal halaman selalu tersendat oleh pemuatan, dan jeda panjang berarti tabnya baru dibuka lagi.
  if (now - began < 2500 || gap > 250) return;
  slow = gap > 34 ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow < 12 || budget.quality < 0.5) return;
  budget.quality *= 0.72;
  slow = 0;
}

function tick(now: number) {
  frame = requestAnimationFrame(tick);
  const gap = Math.max(0, now - last);
  // Di layar 120 Hz ke atas, gerak latar cukup tiap dua frame. Selama digulir atau disentuh, semua frame dipakai.
  if (gap < 10.5 && now > rushing) return;
  last = now;
  keepPace(gap, now);
  const dt = Math.min(gap, 40) / 1000;
  ambient.pace += ((playing ? 1 : 0) - ambient.pace) * (1 - Math.exp(-dt / 0.3));
  if (!playing && ambient.pace < 0.002) ambient.pace = 0;
  ambient.time += dt * ambient.pace;
  moveSpring(lean.x, dt, 0.9, 0.9);
  moveSpring(lean.y, dt, 0.9, 0.9);
  for (const group of [leads, steps])
    for (const step of group) if (!step(dt)) group.delete(step);
  if (leads.size + steps.size > 0) return;
  cancelAnimationFrame(frame);
  frame = 0;
}

/** `first` hanya untuk gerak yang menggeser halamannya sendiri. */
export function run(step: Step, first = false) {
  (first ? leads : steps).add(step);
  if (frame) return;
  last = began = performance.now();
  frame = requestAnimationFrame(tick);
}

export function halt(step: Step) {
  leads.delete(step);
  steps.delete(step);
}

export type Spring = { at: number; to: number; speed: number };

export function springAt(value: number, to = value): Spring {
  return { at: value, to, speed: 0 };
}

/** Pegas dengan `pace` ayunan per detik. `calm` 1 langsung diam di tujuan, makin kecil makin lama bergoyang.
    Selama geraknya dijeda tidak ada yang bergoyang: semuanya cepat sampai lalu diam. */
export function moveSpring(spring: Spring, dt: number, pace: number, calm: number) {
  if (!playing) [pace, calm] = [Math.max(pace, 0.9), Math.max(calm, 1)];
  const stiffness = (pace * 2 * Math.PI) ** 2;
  const friction = 2 * calm * pace * 2 * Math.PI;
  const rounds = Math.max(1, Math.ceil(dt / 0.006));
  for (let i = 0; i < rounds; i++) {
    const pull = stiffness * (spring.to - spring.at) - friction * spring.speed;
    spring.speed += (pull * dt) / rounds;
    spring.at += (spring.speed * dt) / rounds;
  }
  const settled = Math.abs(spring.to - spring.at) < 0.0008 && Math.abs(spring.speed) < 0.004;
  if (settled) {
    spring.at = spring.to;
    spring.speed = 0;
  }
  return !settled;
}

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/** 0 sebelum `from`, 1 sesudah `to`, halus di antaranya. */
export function ease(from: number, to: number, value: number) {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}

/* Jeda dan putar. Pilihan pengunjung diingat; bawaannya mengikuti pengaturan gerak di perangkatnya. */

const MEMORY = "gerak";
const watchers = new Set<() => void>();
let playing = false;
let awake = false;

export const isPlaying = () => playing;

export function onPlaying(watcher: () => void) {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
}

function play(on: boolean) {
  playing = on;
  if (!on) lean.x.to = lean.y.to = 0;
  for (const watcher of watchers) watcher();
}

export function setPlaying(on: boolean) {
  try {
    localStorage.setItem(MEMORY, on ? "jalan" : "jeda");
  } catch {
    // Penyimpanan diblokir: pilihannya tetap berlaku sampai halaman ditutup.
  }
  play(on);
}

/** Menyalakan gerak latar sekali per halaman, lalu mulai membaca kursor dan kemiringan ponsel. */
export function wakeUp() {
  if (awake) return;
  awake = true;
  let kept: string | null = null;
  try {
    kept = localStorage.getItem(MEMORY);
  } catch {}
  play(kept ? kept === "jalan" : !prefersReducedMotion());
  window
    .matchMedia("(prefers-reduced-motion: reduce)")
    .addEventListener("change", ({ matches }) => play(!matches));

  const rush = () => void (rushing = performance.now() + 240);
  for (const name of ["scroll", "pointermove", "touchmove", "wheel"] as const)
    window.addEventListener(name, rush, { passive: true });

  window.addEventListener(
    "pointermove",
    ({ pointerType, clientX, clientY }) => {
      if (pointerType !== "mouse" || !playing) return;
      lean.x.to = (clientX / window.innerWidth) * 2 - 1;
      lean.y.to = (clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", () => {
    lean.x.to = lean.y.to = 0;
  });

  // iOS baru memberi data kemiringan setelah meminta izin lewat dialog, jadi di sana dilewati.
  const tilt = window.DeviceOrientationEvent as
    | (typeof DeviceOrientationEvent & { requestPermission?: unknown })
    | undefined;
  if (!tilt || tilt.requestPermission || !window.matchMedia("(pointer: coarse)").matches) return;
  let rest: { x: number; y: number } | null = null;
  window.addEventListener("deviceorientation", ({ beta, gamma }) => {
    if (beta === null || gamma === null || !playing) return;
    const upright = window.innerHeight >= window.innerWidth;
    const x = upright ? gamma : beta;
    const y = upright ? beta : -gamma;
    rest ??= { x, y };
    // Sikap memegang ponsel berubah-ubah, jadi titik diamnya pelan-pelan ikut.
    rest.x += (x - rest.x) * 0.01;
    rest.y += (y - rest.y) * 0.01;
    lean.x.to = clamp((x - rest.x) / 22, -1, 1);
    lean.y.to = clamp((y - rest.y) / 22, -1, 1);
  });
}
