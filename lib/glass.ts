import { buildProgram, COVER, type Program } from "./gl";
import { FRAGMENT } from "./glass-shader";
import { unwound } from "./intro";
import { budget, halt, run } from "./motion";

export type GlassShape = keyof typeof FRAGMENT;

/** Sifat kaca yang tidak berubah selama bergerak. */
export type GlassLook = {
  shape: GlassShape;
  /** Jarak latar di belakang benda. Di bawah 1,7 gambarnya tetap tegak, di atasnya terbalik. */
  far: number;
  milk: number;
  pearl: number;
  tint: [number, number, number];
  /** 0 untuk benda di langit malam, 1 untuk benda di atas permukaan terang. */
  day?: number;
  /** Khusus cincin: jari-jari foto yang dikelilinginya. */
  globe?: number;
};

/** Letak dan sikap kaca saat ini, dalam piksel CSS terhadap panggungnya. */
export type GlassPose = {
  x: number;
  y: number;
  /** Lebar kanvasnya. */
  size: number;
  turn?: [number, number, number];
};

export type GlassStage = {
  width: number;
  height: number;
  draw(canvas: HTMLCanvasElement, look: GlassLook, pose: GlassPose): void;
  /** Meminta latarnya dilukis ulang sebelum kaca berikutnya digambar. */
  refresh(): void;
};

/** Lebar kanvas dibagi jari-jari bendanya. Shader menghitung dengan angka yang sama. */
export const GLASS_ROOM = 2.06;

type Scene = { canvas: HTMLCanvasElement; width: number; height: number; version: number };
type Texture = { id: WebGLTexture; version: number };
type Engine = {
  /** Mengembalikan false selama shader kacanya masih disusun. */
  render(target: HTMLCanvasElement, scene: Scene, look: GlassLook, pose: GlassPose, sharp: number): boolean;
};

/** Mengisi semua angka shader kaca. `corner` adalah sudut kiri bawah bendanya di kanvas, `toScene` mengubah
    piksel CSS bendanya jadi koordinat gambar latarnya. */
export function pourGlass(
  gl: WebGL2RenderingContext,
  at: Program["at"],
  look: GlassLook,
  { size, turn = [0, 0, 0] }: GlassPose,
  density: number,
  corner: [number, number],
  toScene: number[],
) {
  gl.uniformMatrix3fv(at("uToScene"), false, toScene);
  gl.uniform2f(at("uSize"), size, size / GLASS_ROOM);
  gl.uniform1f(at("uDpr"), density);
  gl.uniform2fv(at("uCorner"), corner);
  gl.uniform3fv(at("uTurn"), turn);
  gl.uniform3fv(at("uTint"), look.tint);
  gl.uniform4f(at("uMatter"), look.far, look.milk, look.pearl, look.day ?? 0);
  gl.uniform1f(at("uGlobe"), look.globe ?? 0);
}

let engine: Engine | null | undefined;
const redraws = new Set<() => void>();

/** Satu konteks WebGL untuk semua benda kaca: browser membatasi jumlah konteks per halaman.
    Tiap benda digambar di sini lalu disalin ke kanvasnya sendiri. */
function openEngine(): Engine | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true });
  if (!gl) return null;

  // Semua bentuknya disusun sejak awal, jadi sudah siap waktu bagian halamannya sampai.
  const build = () =>
    Object.fromEntries(
      Object.entries(FRAGMENT).map(([shape, text]) => [shape, buildProgram(gl, shape, COVER, text)]),
    ) as Record<GlassShape, Program>;
  let programs: ReturnType<typeof build> | null = null;
  void unwound().then(() => (programs ??= build()));
  let textures = new WeakMap<Scene, Texture>();

  const upload = (scene: Scene) => {
    let texture = textures.get(scene);
    if (!texture) {
      texture = { id: gl.createTexture(), version: -1 };
      textures.set(scene, texture);
      gl.bindTexture(gl.TEXTURE_2D, texture.id);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    gl.bindTexture(gl.TEXTURE_2D, texture.id);
    if (texture.version === scene.version) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    texture.version = scene.version;
  };

  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => {
    programs = build();
    textures = new WeakMap();
    for (const redraw of redraws) redraw();
  });

  return {
    render(target, scene, look, pose, sharp) {
      const context = target.getContext("2d");
      const side = Math.round(pose.size * sharp);
      if (!context || side < 2 || gl.isContextLost()) return true;
      // Ditunggu semuanya sekaligus, karena menanyakan shader untuk pertama kali menahan halaman sebentar.
      if (!programs || !Object.values(programs).every((program) => program.ready())) return false;
      const { id, at } = programs[look.shape];
      if (canvas.width < side || canvas.height < side) {
        canvas.width = Math.max(canvas.width, side);
        canvas.height = Math.max(canvas.height, side);
      }
      gl.useProgram(id);
      upload(scene);
      gl.viewport(0, 0, side, side);

      const { x, y, size } = pose;
      const { width, height } = scene;
      pourGlass(gl, at, look, pose, side / size, [0, 0], [
        1 / width, 0, 0,
        0, 1 / height, 0,
        (x - size / 2) / width, (y - size / 2) / height, 1,
      ]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (target.width !== side) target.width = target.height = side;
      else context.clearRect(0, 0, side, side);
      context.drawImage(canvas, 0, canvas.height - side, side, side, 0, 0, side, side);
      return true;
    },
  };
}

/** Menyiapkan satu bagian halaman yang berisi benda kaca. Apa pun yang harus terlihat lewat kacanya
    dilukis `paint` ke kanvas tersembunyi: sekali di awal dan tiap kali ukuran, gambar, atau hurufnya
    berubah. Setelah itu `step` menggerakkan dan menggambar bendanya.
    Mengembalikan null kalau browsernya tidak punya WebGL 2. */
export function openGlass(
  host: HTMLElement,
  {
    paint,
    step,
  }: {
    paint(context: CanvasRenderingContext2D, stage: GlassStage): void;
    step(dt: number, stage: GlassStage): boolean;
  },
) {
  engine ??= openEngine();
  if (!engine) return null;
  const glass = engine;

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: false })!;
  const scene: Scene = { canvas, width: 0, height: 0, version: 0 };
  let open = true;
  let stale = true;
  let inView = false;
  let sharp = 1;
  let waiting = false;

  const stage: GlassStage = {
    width: 0,
    height: 0,
    refresh: () => void (stale = true),
    draw(target, look, pose) {
      if (stale) repaint();
      if (!glass.render(target, scene, look, pose, sharp)) waiting = true;
    },
  };

  function repaint() {
    stale = false;
    const density = Math.min(window.devicePixelRatio, 1.5, 2048 / stage.width);
    if (scene.width !== stage.width || scene.height !== stage.height) {
      scene.width = stage.width;
      scene.height = stage.height;
      canvas.width = Math.round(stage.width * density);
      canvas.height = Math.round(stage.height * density);
    }
    context.setTransform(density, 0, 0, density, 0, 0);
    paint(context, stage);
    scene.version++;
  }

  const measure = () => {
    stage.width = host.clientWidth;
    stage.height = host.clientHeight;
    stale = true;
  };

  const advance = (dt: number) => {
    if (!inView || !stage.width) return false;
    // Di layar biasa kacanya digambar lebih rapat dari pikselnya, supaya tepinya tidak bergerigi.
    const density = Math.max(1.6, Math.min(window.devicePixelRatio, 2));
    sharp = density * budget.quality;
    if (stale) repaint();
    // Selama shadernya belum siap waktunya ditahan, supaya gerak pembukanya tidak lewat tanpa terlihat.
    const held = waiting;
    waiting = false;
    if (step(held ? 0 : dt, stage) || waiting) return true;
    if (budget.quality < 1) {
      sharp = density;
      step(0, stage);
    }
    return false;
  };
  const wake = () => run(advance);
  const redraw = () => {
    if (!open) return;
    measure();
    wake();
  };

  const resizes = new ResizeObserver(redraw);
  resizes.observe(host);
  const views = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      if (inView) wake();
    },
    { rootMargin: "120px" },
  );
  views.observe(host);

  // Gambar dan huruf yang terlambat datang juga harus terlihat lewat kacanya.
  const images = host.querySelectorAll("img");
  for (const image of images) image.addEventListener("load", redraw);
  document.fonts.ready.then(redraw);
  host.addEventListener("animationend", redraw);
  redraws.add(redraw);

  return {
    wake,
    destroy() {
      open = false;
      halt(advance);
      resizes.disconnect();
      views.disconnect();
      redraws.delete(redraw);
      for (const image of images) image.removeEventListener("load", redraw);
      host.removeEventListener("animationend", redraw);
    },
  };
}
