import { SKY_FILES } from "./boot";
import { allBuilt, buildProgram, COVER, fetchBitmap, makeTexture, noiseTexture, rampTexture, rgb, type Program } from "./gl";
import { revealed, stageReady, unwound } from "./intro";
import { openLetters } from "./letters";
import { openMoon } from "./moon";
import { ambient, budget, clamp, ease, halt, isPlaying, lean, onPlaying, run, stirring } from "./motion";
import { openRose } from "./rose";
import { LINE_FRAGMENT, LINE_VERTEX, SKY, STAR_FRAGMENT, STAR_VERTEX, STOPS, WORDS } from "./sky-shader";
import { openThread } from "./thread";

type Vec = [number, number, number];
type Point = { x: number; y: number; depth: number };

/** Arah pandang di puncak halaman, dalam kerangka timur, utara, zenit: langit Tangerang pada 15 Agustus 2024
    pukul 20.00. `focus` dan `centre` dalam lebar layar. `frame` adalah letak gambar sutranya di layar. */
type View = {
  right: Vec;
  up: Vec;
  front: Vec;
  focus: number;
  centre: number;
  silk: string;
  flow: string;
  frame: [x: number, y: number, wide: number, tall: number];
};

const WIDE: View = {
  right: [-0.88135, -0.46858, 0.06041],
  up: [-0.18898, 0.46684, 0.86392],
  front: [0.43301, -0.75, 0.5],
  focus: 0.41606987,
  centre: 0.375,
  ...SKY_FILES.wide,
  frame: [-0.05, -0.05, 1 / 1.1, 1 / 0.85],
};
const PHONE: View = {
  right: [-0.88393, -0.33261, -0.32869],
  up: [-0.46041, 0.742, 0.4873],
  front: [-0.0818, -0.58206, 0.80902],
  focus: 0.96667827,
  centre: 1.0907,
  ...SKY_FILES.phone,
  frame: [-0.07963, -0.07963, 1 / 1.15926, 1 / 2.34074],
};

/** Pusat galaksi, arah putarannya, dan kutubnya, dalam kerangka yang sama. */
const CORE: Vec = [0.00547, -0.38558, 0.92266];
const SIDE: Vec = [0.5236, 0.78718, 0.32586];
const POLE: Vec = [-0.85195, 0.48132, 0.2062];

const SILK: [number, string][] = [
  [0, "#1b2652"],
  [0.16, "#33396f"],
  [0.34, "#6f5c8f"],
  [0.52, "#c17c9f"],
  [0.7, "#eba9bb"],
  [0.86, "#f8cfcf"],
  [1, "#fdebdf"],
];

/** Mutiara huruf namanya, dari sisi yang berpaling sampai sisi yang menghadap cahaya. */
const PEARL: [number, string][] = [
  [0, "#54407c"],
  [0.24, "#a0629c"],
  [0.42, "#e9a3ba"],
  [0.58, "#f9d7d9"],
  [0.7, "#fdf1ec"],
  [1, "#fffaf6"],
];

/** Tanah Bulan di siang hari, dan sepanjang garis malamnya. */
const GROUND: [number, string][] = [
  [0, "#8f6a98"],
  [0.22, "#c795b0"],
  [0.42, "#ecc3c8"],
  [0.6, "#f8e6e1"],
  [0.8, "#fff6ef"],
  [1, "#fffdf9"],
];
const DUSK: [number, string][] = [
  [0, "#1a2550"],
  [0.1, "#33346b"],
  [0.26, "#7d5588"],
  [0.44, "#d07f9d"],
  [0.62, "#f2b8c0"],
  [0.8, "#fbdcd6"],
  [1, "#fff4ec"],
];

/** Dari puncak sampai dasar halaman, kamera berputar sejauh ini (radian): dari pusat Bima Sakti di Scorpius
    dan Sagitarius, melewati Orion, sampai ke langit utara. */
const ARC = 3.3;

/** Tulisan yang dibaca langsung di atas langit. */
const PROSE =
  ".hero-copy > p, .work-head :is(h2, p), .project-text > *, .work-note, .journey :is(h2, h3, h4, li p), " +
  ".contact-text > :is(h2, p, a, ul), .venus figcaption";

/** Yang juga jangan tertutup label rasi. */
const CONTROLS = ".hero-actions > *, .work-filter, .portrait, .copy-email > button, .contact footer :is(p, a)";

/** Wajah, badan, dan kaki Annisa di dalam fotonya: kiri, atas, kanan, bawah. */
const POSE = [
  [0.16, 0, 0.42, 0.18],
  [0.08, 0.18, 0.74, 0.54],
  [0.3, 0.54, 1, 1],
];

/** Kisi tempat sutranya tersibak. */
const COLUMNS = 40;

type Box = { left: number; top: number; right: number; bottom: number };

type Figure = {
  name: string;
  local: string;
  first: number;
  count: number;
  lead: string;
  far: number;
  show: number;
  grow: number;
};

/** Rasi di dekat satu titik di layar, dan ujung garisnya yang terdekat. */
type Near = { figure: Figure; end: number };

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const blend = (a: Vec, s: number, b: Vec, t: number): Vec => [
  a[0] * s + b[0] * t,
  a[1] * s + b[1] * t,
  a[2] * s + b[2] * t,
];
const unit = (v: Vec): Vec => blend(v, 1 / Math.hypot(...v), v, 0);

/** Kebalikan dari penyimpanan oktahedral di `bintang.bin`. */
function unfold(u: number, v: number): Vec {
  let x = (u / 65535) * 2 - 1;
  let y = (v / 65535) * 2 - 1;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  return unit([x, y, z]);
}

/** Seberapa jauh bintang ikut bergeser saat pengamat melangkah: makin dekat makin jauh. 255 berarti jaraknya
    tidak diketahui. */
const nearness = (far: number) =>
  far === 255 ? 0.15 : Math.min(2.2, (64 / 2 ** (far / 25 + 2)) ** 0.6);

const readFar = (light: number) =>
  `sekitar ${light.toLocaleString("id-ID", { maximumFractionDigits: 1 })} tahun cahaya dari sini`;

/** Langit hidup di belakang seluruh halaman: malam, sutra Bima Sakti yang mengalir, 5.080 bintang sungguhan
    di arah dan jarak aslinya, garis rasi di bawah kursor, lalu fajar di ujung halaman.
    `onLive` memberi tahu kapan gambar diamnya boleh disembunyikan. Null kalau browsernya tanpa WebGL 2. */
export function openSky(
  canvas: HTMLCanvasElement,
  sign: HTMLElement,
  onLive: (live: boolean) => void,
) {
  const context = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!context) return null;
  const gl = context;
  const page = document.getElementById("page")!;
  const dawnImage = document.querySelector<HTMLImageElement>(".contact-dawn");
  const phone = window.matchMedia("(max-width: 760px)");
  const [title, note] = sign.children;
  const name = document.querySelector<HTMLElement>(".hero-name")!;
  const years = [...document.querySelectorAll<HTMLElement>(".journey-year h3")];
  const path = document.querySelector<HTMLElement>(".constellation")!;
  const ground = document.querySelector<HTMLElement>(".about")!;
  const bloom = document.querySelector<HTMLElement>(".venus-rose")!;

  let view = phone.matches ? PHONE : WIDE;
  let programs: { sky: Program; star: Program; line: Program } | null = null;
  let letters: ReturnType<typeof openLetters> | null = null;
  let moon: ReturnType<typeof openMoon> | null = null;
  let thread: ReturnType<typeof openThread> | null = null;
  let rose: ReturnType<typeof openRose> | null = null;
  let textures: Record<"silk" | "flow" | "ramp" | "noise" | "brush" | "dawn" | "dawnFlow", WebGLTexture>;
  let starArray: WebGLVertexArrayObject;
  let lineArray: WebGLVertexArrayObject;
  let starCount = 0;
  let figures: Figure[] = [];
  /** Dua ujung tiap garis rasi: arah dan kedekatannya. */
  let segments = new Float32Array(0);

  let closed = false;
  let live = false;
  /** Pembukanya sudah menyingkir, jadi langitnya boleh mulai bergerak. */
  let opened = false;
  let round = 0;
  let width = 0;
  let height = 0;
  let rate = 0;
  let pitch = 0;
  let drift = 0;
  let arrival = 0;
  let dawnReady = 0;
  let hasDawn = false;
  let rows = 0;
  let silkGone = 0;
  const stops = new Float32Array(STOPS * 4);
  const words = new Float32Array(WORDS * 4);
  let prose: Box[] = [];
  let nameLines: Box[] = [];
  let controls: Box[] = [];
  let body: Box[] = [];
  let heroHeight = 1;
  let dawnBox = { left: 0, top: 1e6, width: 1, height: 1 };
  let roseBox = { top: 1e6, bottom: 1e6 };
  /** Bagian yang tertutup gambar Bulan yang diam. Selama hanya itu yang terlihat, langitnya tidak digambar. */
  let hidden = { from: 0, to: 0 };

  let right: Vec = view.right;
  let up: Vec = view.up;
  let front: Vec = view.front;
  let shift: Vec = [0, 0, 0];

  const brush = { x: 0, y: 0, dx: 0, dy: 0, press: 0, still: 9, data: new Float32Array(0), busy: false };
  let probe: { x: number; y: number; reach: number } | null = null;
  let shown: Figure | null = null;
  /** Rasi yang namanya tertulis di label, juga selama label itu memudar. */
  let named: Figure | null = null;
  /** Ujung garis rasi tempat labelnya menempel. */
  let anchor = 0;
  let spot = [1, 18];
  /** Lebar dan tinggi labelnya, diukur waktu tulisannya berganti. */
  let card = [0, 0];
  let seenAt = 0;
  /** Rasi di bawah kursor, sejak kapan dicari, dan sudah berapa lama kursornya di situ. */
  let found: Near | null = null;
  let sought = 1;
  let dwell = 0;
  let greeting = 0;

  const focus = () => view.focus * width;

  const roseSeen = () => roseBox.top < window.scrollY + height && roseBox.bottom > window.scrollY;

  function aim() {
    const across = lean.x.at * 0.034;
    const down = pitch + lean.y.at * 0.022;
    const level = blend(view.front, Math.cos(down), view.up, -Math.sin(down));
    up = blend(view.up, Math.cos(down), view.front, Math.sin(down));
    right = blend(view.right, Math.cos(across), level, -Math.sin(across));
    front = blend(level, Math.cos(across), view.right, Math.sin(across));
    shift = [lean.x.at * 0.034, lean.y.at * -0.024, (1 - arrival) ** 3 * -0.5];
  }

  function project(sky: Vec, near: number): Point {
    const p = unit([
      dot(right, sky) - shift[0] * near,
      dot(up, sky) - shift[1] * near,
      dot(front, sky) - shift[2] * near,
    ]);
    const k = (2 * focus()) / Math.max(1 + p[2], 0.02);
    return { x: width / 2 + p[0] * k, y: view.centre * width - p[1] * k, depth: p[2] };
  }

  /** Satu ujung garis rasi di layar. `at` adalah letaknya di `segments`. */
  const place = (at: number) => project([segments[at], segments[at + 1], segments[at + 2]], segments[at + 3]);

  /* Bahan */

  async function takeView(turn: number) {
    const [silk, flow] = await Promise.all([fetchBitmap(view.silk), fetchBitmap(view.flow)]);
    if (closed || turn !== round) return;
    gl.bindTexture(gl.TEXTURE_2D, textures.silk);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, silk);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, textures.flow);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, flow);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    silk.close();
    flow.close();
  }

  async function takeDawn() {
    const turn = round;
    if (!dawnImage?.complete || !dawnImage.naturalWidth || !programs) return;
    const [dawn, flow] = await Promise.all([
      createImageBitmap(dawnImage, { premultiplyAlpha: "none", colorSpaceConversion: "none" }),
      fetchBitmap("/assets/langit/fajar-arus.webp"),
    ]);
    if (closed || turn !== round) return;
    gl.bindTexture(gl.TEXTURE_2D, textures.dawn);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, dawn);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, textures.dawnFlow);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, flow);
    dawn.close();
    flow.close();
    hasDawn = true;
    wake();
  }

  function takeStars(file: ArrayBuffer, list: (string | number)[][]) {
    const [count, lines] = new Uint16Array(file, 0, 2);
    const u = new Uint16Array(file, 4, count);
    const v = new Uint16Array(file, 4 + 2 * count, count);
    const pairs = new Uint16Array(file, 4 + 4 * count, lines * 2);
    const bytes = 4 + 4 * count + 4 * lines;
    const far = new Uint8Array(file, bytes + 2 * count, count);
    starCount = count;
    segments = new Float32Array(lines * 8);
    pairs.forEach((star, i) =>
      segments.set([...unfold(u[star], v[star]), nearness(far[star])], i * 4),
    );
    figures = list.map(([, name, first, amount, lead, , light, local]) => ({
      name: String(name),
      local: String(local ?? ""),
      first: Number(first),
      count: Number(amount),
      lead: String(lead),
      far: Number(light),
      show: 0,
      grow: 0,
    }));

    starArray = gl.createVertexArray();
    gl.bindVertexArray(starArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, file, gl.STATIC_DRAW);
    // Berurutan seperti masukan shader bintangnya: arah (dua angka), terang, warna, jauh.
    for (const [at, [type, offset]] of [
      [gl.UNSIGNED_SHORT, 4],
      [gl.UNSIGNED_SHORT, 4 + 2 * count],
      [gl.UNSIGNED_BYTE, bytes],
      [gl.UNSIGNED_BYTE, bytes + count],
      [gl.UNSIGNED_BYTE, bytes + 2 * count],
    ].entries()) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 1, type, true, 0, offset);
      gl.vertexAttribDivisor(at, 1);
    }

    lineArray = gl.createVertexArray();
    gl.bindVertexArray(lineArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, segments, gl.STATIC_DRAW);
    for (const at of [0, 1]) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 32, at * 16);
      gl.vertexAttribDivisor(at, 1);
    }
    gl.bindVertexArray(null);
  }

  async function start() {
    const turn = ++round;
    // Shadernya diantrekan setelah semua kanvas dibuka, karena membuka kanvas WebGL menunggu antrean itu.
    await unwound();
    if (closed || turn !== round) return;
    programs = {
      sky: buildProgram(gl, "langit", COVER, SKY),
      star: buildProgram(gl, "bintang", STAR_VERTEX, STAR_FRAGMENT, ["aU", "aV", "aBright", "aColor", "aFar"]),
      line: buildProgram(gl, "rasi", LINE_VERTEX, LINE_FRAGMENT, ["aFrom", "aTo"]),
    };
    textures = {
      silk: makeTexture(gl, { mips: true }),
      flow: makeTexture(gl),
      ramp: rampTexture(gl, [SILK, PEARL, GROUND, DUSK]),
      noise: noiseTexture(gl),
      brush: makeTexture(gl),
      dawn: makeTexture(gl, { mips: true }),
      dawnFlow: makeTexture(gl),
    };
    letters = openLetters(gl, [
      { host: name, gone: () => ease(0, 0.75, window.scrollY / heroHeight) },
      ...years.map((host) => ({ host, gone: ({ top }: DOMRect, size: number) => ease(0, 1, (70 - top) / size) })),
    ]);
    moon = openMoon(gl, ground, wake);
    thread = openThread(gl, path);
    rose = openRose(gl, bloom, wake);
    rows = 0;
    hasDawn = false;
    try {
      const [stars, list] = await Promise.all([
        fetch(SKY_FILES.stars).then((answer) => answer.arrayBuffer()),
        fetch(SKY_FILES.figures).then((answer) => answer.json()),
        takeView(turn),
      ]);
      await allBuilt();
      if (closed || turn !== round) return;
      takeStars(stars, list);
    } catch {
      // Jaringan putus di tengah jalan: gambar diamnya tetap dipakai.
      return stageReady();
    }
    measure();
    live = true;
    draw();
    onLive(true);
    void takeDawn();
    void letters?.carved.then(() => {
      if (closed) return;
      // Sekali digambar di balik pembukanya, supaya gambar pertama hurufnya tidak menahan gerak masuknya.
      letters?.step(0, height);
      draw();
      stageReady();
    });
    await revealed;
    opened = true;
    wake();
    // Letak namanya baru benar setelah gerak pembukanya selesai.
    await Promise.allSettled(name.getAnimations({ subtree: true }).map(({ finished }) => finished));
    if (!closed) measure();
  }

  /* Letak bagian halaman */

  function measure() {
    const wide = canvas.clientWidth;
    const scroll = window.scrollY;
    const frame = (part: Element) => {
      const { top, bottom, left, right: end, width: long, height: tall } = part.getBoundingClientRect();
      return { top: top + scroll, bottom: bottom + scroll, left, right: end, width: long, height: tall };
    };
    const box = (selector: string) => frame(document.querySelector(selector)!);
    const fresh = wide !== width;
    width = wide;
    height = canvas.clientHeight;
    if (!width || !height) return;

    const hero = box(".hero");
    const work = box(".work");
    const land = box(".about-ground");
    const journey = box(".journey");
    const contact = box(".contact");
    heroHeight = hero.height;
    hidden = { from: land.top + width * 0.15, to: land.bottom };
    if (dawnImage) dawnBox = box(".contact-dawn");
    roseBox = box(".venus-rose");
    letters?.measure();
    thread?.measure();
    moon?.measure();
    const range = document.createRange();
    // Selebar tulisannya, bukan selebar kotaknya.
    const written = (text: Element) => {
      range.selectNodeContents(text);
      const { left, top, right: end, bottom } = range.getBoundingClientRect();
      return { left, top: top + scroll, right: end, bottom: bottom + scroll };
    };
    prose = [...page.querySelectorAll(PROSE)].map(written);
    nameLines = [...name.children].map(written);
    const photo = box(".hero-figure");
    const [face, ...rest] = POSE.map(([left, top, end, bottom]) => ({
      left: photo.left + photo.width * left,
      top: photo.top + photo.height * top,
      right: photo.left + photo.width * end,
      bottom: photo.top + photo.height * bottom,
    }));
    body = rest;
    controls = [face, ...[...page.querySelectorAll(CONTROLS)].map(frame)];
    card = [sign.offsetWidth, sign.offsetHeight];
    const style = getComputedStyle(document.documentElement);
    const tone = (name: string) => rgb(style.getPropertyValue(name).trim());
    const [deep, night, soft] = ["--night-deep", "--night", "--night-soft"].map(tone);
    [
      [deep, hero.top],
      [soft, hero.bottom],
      [night, work.bottom],
      [night, journey.top],
      [deep, journey.bottom],
      [night, contact.top + contact.height * 0.4],
      [night, contact.bottom],
    ].forEach(([color, at], i) => stops.set([...(color as number[]), at as number], i * 4));
    // Menyaring proyek memendekkan halaman; laju putarnya tetap supaya langitnya tidak melompat.
    if (fresh) {
      rate = ARC / Math.max(page.offsetHeight - height, 1);
      pitch = scroll * rate;
    }
  }

  function fitBrush() {
    const wanted = clamp(Math.round((COLUMNS * height) / width), 12, 90);
    if (wanted === rows) return;
    rows = wanted;
    brush.data = new Float32Array(COLUMNS * rows * 4);
    gl.bindTexture(gl.TEXTURE_2D, textures.brush);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, COLUMNS, rows, 0, gl.RGBA, gl.FLOAT, brush.data);
  }

  /** Sutranya tersibak dari kursor, ikut terseret ke arah geraknya, lalu pelan-pelan menutup lagi. */
  function comb(dt: number) {
    brush.still += dt;
    const playing = isPlaying();
    const here = playing && brush.still < 0.9 ? 1 : 0;
    const linger = playing ? 1 : 0.2;
    brush.press += (here - brush.press) * (1 - Math.exp(-dt / (here ? 0.18 : 0.7 * linger)));
    if (brush.press < 0.002 && !brush.busy) return;
    const { data } = brush;
    const reach = 0.075;
    const pull = clamp(Math.hypot(brush.dx, brush.dy) / width, 0, 0.08);
    const way = Math.atan2(brush.dy, brush.dx);
    const quick = 1 - Math.exp(-dt / 0.09);
    const slow = 1 - Math.exp(-dt / (1.1 * linger));
    let most = 0;
    for (let row = 0, i = 0; row < rows; row++) {
      for (let column = 0; column < COLUMNS; column++, i += 4) {
        const x = (column + 0.5) / COLUMNS - brush.x / width;
        const y = (((row + 0.5) / rows) * height - brush.y) / width;
        const near = Math.exp(-(x * x + y * y) / (reach * reach)) * brush.press;
        const goals = [
          (x / reach) * near * 0.03 + Math.cos(way) * pull * near * 0.6,
          (y / reach) * near * 0.03 + Math.sin(way) * pull * near * 0.6,
          near,
        ];
        for (let c = 0; c < 3; c++) {
          const rising = Math.abs(goals[c]) > Math.abs(data[i + c]);
          data[i + c] += (goals[c] - data[i + c]) * (rising ? quick : slow);
        }
        most = Math.max(most, data[i + 2]);
      }
    }
    brush.dx *= Math.exp(-dt / 0.12);
    brush.dy *= Math.exp(-dt / 0.12);
    brush.busy = most > 0.004;
    gl.bindTexture(gl.TEXTURE_2D, textures.brush);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLUMNS, rows, gl.RGBA, gl.FLOAT, data);
  }

  /* Rasi */

  /** Rasi yang garisnya paling dekat dengan titik di layar, beserta ujung garis yang terdekat. */
  function nearest({ x, y, reach }: { x: number; y: number; reach: number }) {
    let best: Near | null = null;
    for (const figure of figures) {
      for (let i = figure.first; i < figure.first + figure.count; i++) {
        const [a, b] = [place(i * 8), place(i * 8 + 4)];
        if (a.depth < -0.2 || b.depth < -0.2) continue;
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        const gap = Math.hypot(a.x + dx * t - x, a.y + dy * t - y);
        if (gap > reach) continue;
        reach = gap;
        best = { figure, end: t < 0.5 ? i * 8 : i * 8 + 4 };
      }
    }
    return best;
  }

  /** Seluas apa kotak di layar ini menutupi bagian-bagian halaman. */
  function covered({ left, top, right: end, bottom }: Box, parts: Box[]) {
    const scroll = window.scrollY;
    return parts.reduce((sum, part) => {
      const long = Math.min(part.right, end) - Math.max(part.left, left);
      const tall = Math.min(part.bottom - scroll, bottom) - Math.max(part.top - scroll, top);
      return sum + Math.max(0, long) * Math.max(0, tall);
    }, 0);
  }

  /** Rasi bernama yang paling utuh terlihat di langit kosong. Yang ujungnya jatuh di belakang tulisan dilewati. */
  function inTheOpen() {
    const look = (at: number) => {
      const { x, y, depth } = place(at);
      if (depth < 0 || x < 40 || x > width - 40 || y < 110 || y > height - 40) return 0;
      if (covered({ left: x - 1, top: y - 1, right: x + 1, bottom: y + 1 }, prose)) return -Infinity;
      return Number(isSky(document.elementFromPoint(x, y)));
    };
    return figures
      .filter(({ count, lead }) => lead && count > 3)
      .map((figure) => {
        const ends = Array.from({ length: figure.count * 2 }, (_, i) => figure.first * 8 + i * 4);
        const seen = ends.map(look);
        const part = seen.reduce((sum, one) => sum + one) / ends.length;
        return { figure, end: ends[seen.indexOf(1)], part };
      })
      .filter(({ part }) => part > 0.6)
      .sort((a, b) => b.part - a.part)[0];
  }

  /** Kotak label di dekat bintangnya. `across` dari -1 (seluruhnya di kiri) sampai 1 (seluruhnya di kanan), tepi
      atasnya sejauh `drop` dari bintang itu. */
  function label([across, drop]: number[], { x, y } = place(anchor)) {
    const [long, tall] = card;
    // Jauhi navbar dan tombol jeda.
    const [above, below] = [96, 72];
    const left = clamp(x - long / 2 + across * (long / 2 + 20), 14, Math.max(14, width - long - 14));
    const top = clamp(y + drop, above, Math.max(above, height - tall - below));
    return { left, top, right: left + long, bottom: top + tall };
  }

  /** Tempat label yang jangan sampai menutupi tulisan, sebisanya juga tidak menutupi garis rasinya sendiri atau
      Annisa, dan tetap sedekat mungkin dengan bintangnya. */
  function findSpot({ first, count }: Figure) {
    const star = place(anchor);
    const [, tall] = card;
    const others = [...nameLines, ...prose, ...controls];
    const marks = [star];
    for (let i = first; i < first + count; i++) {
      const [a, b] = [place(i * 8), place(i * 8 + 4)];
      for (const t of [0, 0.25, 0.5, 0.75, 1])
        marks.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, depth: 1 });
    }
    let best = [1, 18];
    let least = Infinity;
    for (const drop of [18, -18 - tall, ...Array.from({ length: 53 }, (_, i) => (i - 26) * 12 - tall / 2)]) {
      for (const across of [1, -1, 0.5, -0.5, 0]) {
        const box = label([across, drop], star);
        const { left, top, right: end, bottom } = box;
        const roomy = { left: left - 12, top: top - 12, right: end + 12, bottom: bottom + 12 };
        const hit = marks.filter(({ x, y }) => x > left - 8 && x < end + 8 && y > top - 8 && y < bottom + 8).length;
        const far = Math.hypot(
          Math.max(left - star.x, 0, star.x - end),
          Math.max(top - star.y, 0, star.y - bottom),
        );
        const cost = covered(roomy, others) * 1000 + covered(box, body) * 0.05 + hit * 25 + far / 2;
        if (cost < least) [best, least] = [[across, drop], cost];
      }
    }
    return best;
  }

  function point(figure: Figure | null, end = figure ? figure.first * 8 : 0) {
    if (figure === shown) return;
    shown = figure;
    if (!figure) return;
    named = figure;
    seenAt = window.scrollY;
    figure.grow = Math.min(figure.grow, figure.show);
    anchor = end;
    title.textContent = figure.local ? `${figure.name}, ${figure.local}` : figure.name;
    note.textContent = figure.lead && figure.far ? `${figure.lead}, ${readFar(figure.far)}` : "";
    card = [sign.offsetWidth, sign.offsetHeight];
    spot = findSpot(figure);
  }

  function trace(dt: number) {
    if (probe) {
      // Dua puluh kali per detik sudah terasa seketika. Mencarinya di tiap bingkai terlalu mahal.
      sought += dt;
      if (sought > 0.05) {
        sought = 0;
        const near = nearest(probe);
        if (near?.figure !== found?.figure) dwell = 0;
        found = near;
      }
      dwell += dt;
      if (dwell > (found ? 0.1 : 0.45)) point(found?.figure ?? null, found?.end);
      greeting = -1;
    } else if (greeting >= 0 && live && arrival >= 1 && !phone.matches) {
      // Sekali di awal, satu rasi menyala sendiri supaya terlihat bahwa langitnya bisa disentuh.
      greeting += dt;
      if (window.scrollY > heroHeight * 0.3 || greeting > 5.5) {
        point(null);
        greeting = -1;
      } else if (greeting > 0.6 && !shown) {
        const free = inTheOpen();
        if (free) point(free.figure, free.end);
        else greeting = -1;
      }
    }
    let moving = false;
    for (const figure of figures) {
      const goal = figure === shown ? 1 : 0;
      if (!goal && !figure.show) continue;
      moving = true;
      figure.show = clamp(figure.show + (goal ? dt / 0.3 : -dt / 0.55), 0, 1);
      figure.grow = clamp(figure.grow + (goal ? dt / 0.9 : 0), 0, 1);
      if (!figure.show) figure.grow = 0;
    }
    return moving;
  }

  /* Gambar */

  function draw() {
    if (!programs || !width) return;
    const density = Math.min(window.devicePixelRatio, phone.matches ? 2 : 1.5) * budget.quality;
    const wide = Math.round(width * density);
    const tall = Math.round(height * density);
    if (canvas.width !== wide || canvas.height !== tall) {
      canvas.width = wide;
      canvas.height = tall;
    }
    aim();
    fitBrush();
    gl.viewport(0, 0, wide, tall);
    const scroll = window.scrollY;
    const time = ambient.time;
    const { sky, star, line } = programs;
    const { ramp, silk, noise } = textures;
    const stage = { width, height, density: wide / width, tall };
    const landed = moon?.seen(height) ?? false;
    const bare = landed ? moon!.bare(height) : { from: 0, to: height };
    if (bare.to <= bare.from) {
      moon!.draw({ ...stage, ramp, noise });
      return;
    }
    const lens = ({ at }: Program) => {
      gl.uniform4f(at("uSize"), width, height, wide / width, scroll);
      gl.uniform3f(at("uLens"), width / 2, view.centre * width, 2 * focus());
      gl.uniform4f(at("uDawnBox"), dawnBox.left, dawnBox.top - scroll, dawnBox.width, dawnBox.height);
      gl.uniformMatrix3fv(at("uAim"), false, [
        ...[0, 1, 2].flatMap((i) => [right[i], up[i], front[i]]),
      ]);
      gl.uniform3fv(at("uShift"), shift);
    };

    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, Math.floor((height - bare.to) * stage.density), wide, Math.ceil((bare.to - bare.from) * stage.density) + 1);
    gl.bindVertexArray(null);
    gl.useProgram(sky.id);
    lens(sky);
    (["silk", "flow", "ramp", "noise", "brush", "dawn", "dawnFlow"] as const).forEach((name, unitAt) => {
      gl.activeTexture(gl.TEXTURE0 + unitAt);
      gl.bindTexture(gl.TEXTURE_2D, textures[name]);
      gl.uniform1i(sky.at(`u${name[0].toUpperCase()}${name.slice(1)}`), unitAt);
    });
    gl.activeTexture(gl.TEXTURE0);
    const home = (v: Vec): Vec => [dot(view.right, v), dot(view.up, v), dot(view.front, v)];
    gl.uniformMatrix3fv(sky.at("uBack"), false, [...home(right), ...home(up), ...home(front)]);
    gl.uniform4fv(sky.at("uFrame"), view.frame);
    gl.uniform3fv(sky.at("uCore"), home(CORE));
    gl.uniform3fv(sky.at("uSide"), home(SIDE));
    gl.uniform3fv(sky.at("uPole"), home(POLE));
    gl.uniform4fv(sky.at("uStops"), stops);
    gl.uniform2f(sky.at("uLight"), -0.6 - lean.x.at * 0.8, -0.7 - lean.y.at * 0.6);
    gl.uniform3f(sky.at("uState"), time, silkGone, dawnReady);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const figure of figures) {
      if (!figure.show) continue;
      gl.useProgram(line.id);
      lens(line);
      gl.uniform1f(line.at("uGrow"), 1 - (1 - figure.grow) ** 3);
      gl.uniform1f(line.at("uShow"), figure.show * 0.62);
      gl.bindVertexArray(lineArray);
      for (const end of [0, 1]) gl.vertexAttribPointer(end, 4, gl.FLOAT, false, 32, figure.first * 32 + end * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, figure.count);
    }
    words.fill(-1e4);
    prose
      .filter(({ top, bottom }) => bottom > scroll - 30 && top < scroll + height + 30)
      .slice(0, WORDS)
      .forEach(({ left, top, right: end, bottom }, i) =>
        words.set([left, top - scroll, end, bottom - scroll], i * 4),
      );
    gl.useProgram(star.id);
    lens(star);
    gl.uniform4fv(star.at("uWords"), words);
    gl.uniform3f(star.at("uDrift"), 0, drift, time);
    gl.bindVertexArray(starArray);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, starCount);
    gl.bindVertexArray(null);
    gl.disable(gl.SCISSOR_TEST);
    if (landed) moon!.draw({ ...stage, ramp, noise });
    letters?.draw({ ...stage, ramp, silk, frame: view.frame });
    if (thread?.seen(height)) thread.draw(stage);
    if (roseSeen()) rose?.draw(stage);
    gl.disable(gl.BLEND);
  }

  const step = (dt: number) => {
    if (closed || !live || !opened || !width) return false;
    const playing = isPlaying();
    const scroll = window.scrollY;
    const goal = scroll * rate;
    const before = pitch;
    // Sedikit tertinggal dari halamannya, seperti kamera yang berat. Saat dijeda, ia berpindah tanpa menyusul.
    pitch += (goal - pitch) * (playing ? 1 - Math.exp(-dt / 0.1) : 1);
    drift = playing && dt > 0 ? (((before - pitch) * focus()) / dt / 60) * 1.2 : 0;
    arrival = playing ? Math.min(1, arrival + dt / 2.6) : 1;
    silkGone = ease(0.3, 1.05, scroll / heroHeight);
    dawnReady = hasDawn ? Math.min(1, dawnReady + dt / 0.6) : 0;
    const tracing = trace(dt);
    const lettering = letters?.step(dt, height) ?? false;
    const landing = moon?.seen(height) ? moon.step(dt, height) : false;
    const threading = thread?.seen(height) ? thread.step(dt, height) : false;
    const blooming = rose?.step(dt, roseSeen()) ?? false;
    comb(dt);
    const covered = !moon?.seen(height) && scroll > hidden.from && scroll + height < hidden.to;
    if (!covered) draw();
    // Labelnya memudar bersama garis rasinya. Lewat transisi CSS, Firefox tersendat karena labelnya juga berpindah.
    // Ditulis paling akhir, supaya letak halaman yang dibaca di atas tidak perlu dihitung ulang karenanya.
    if (named) {
      const { left, top } = label(spot);
      sign.style.translate = `${left.toFixed(1)}px ${top.toFixed(1)}px`;
      sign.style.opacity = named.show.toFixed(2);
      if (!named.show && !shown) named = null;
    }
    return (
      playing || stirring() || arrival < 1 || (hasDawn && dawnReady < 1) || tracing || lettering || landing ||
      threading || blooming || brush.busy
    );
  };
  const wake = () => run(step);

  /* Pengunjung */

  const FILLED =
    "a, button, canvas, dialog, input, img, h1 span, h2, h3, h4, p, dl, figure, .about, .constellation, .lg-track, .project";
  let press: { x: number; y: number; at: number } | null = null;
  const isSky = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest("#page")) && !target.closest(FILLED);
  /** Tanah Bulan yang kosong, bukan tulisan atau fotonya. */
  const isGround = (target: EventTarget | null) =>
    target instanceof Element && ground.contains(target) && !target.closest("a, button, h2, p, dl, .portrait");

  const onMove = (event: PointerEvent) => {
    if (!isPlaying()) return;
    const { clientX, clientY, pointerType } = event;
    if (brush.still < 0.3) {
      brush.dx += clientX - brush.x;
      brush.dy += clientY - brush.y;
    }
    brush.x = clientX;
    brush.y = clientY;
    brush.still = 0;
    if (pointerType === "mouse") probe = isSky(event.target) ? { x: clientX, y: clientY, reach: 46 } : null;
    if (pointerType === "mouse" && !probe) point(null);
    if (pointerType === "mouse") letters?.touch(clientX, clientY, 1);
    thread?.touch(clientX, clientY, true);
    if (pointerType === "mouse") moon?.touch(clientX, clientY, true);
    wake();
  };
  const onTouch = ({ touches }: TouchEvent) => {
    if (!isPlaying() || !touches[0]) return;
    const { clientX, clientY } = touches[0];
    brush.dx += brush.still < 0.3 ? clientX - brush.x : 0;
    brush.dy += brush.still < 0.3 ? clientY - brush.y : 0;
    brush.x = clientX;
    brush.y = clientY;
    brush.still = 0;
    wake();
  };
  const onDown = (event: PointerEvent) => {
    press = { x: event.clientX, y: event.clientY, at: event.timeStamp };
  };
  const onUp = (event: PointerEvent) => {
    if (!press) return;
    const tapped =
      event.timeStamp - press.at < 400 && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 10;
    press = null;
    if (!tapped) return;
    if (event.pointerType !== "mouse") thread?.touch(0, 0, false);
    const titled = [name, ...years].some((title) => title.contains(event.target as Node));
    if (titled && letters?.tap(event.clientX, event.clientY)) return wake();
    if (isGround(event.target) && moon?.tap(event.clientX, event.clientY)) return wake();
    if (event.pointerType === "mouse") return;
    greeting = -1;
    const found = isSky(event.target) ? nearest({ x: event.clientX, y: event.clientY, reach: 70 }) : null;
    point(found?.figure === shown ? null : (found?.figure ?? null), found?.end);
    wake();
  };
  const onLeave = (event?: PointerEvent) => {
    probe = null;
    // Jari yang diangkat juga terhitung pergi, padahal rasinya baru saja disentuh.
    if (!event || event.pointerType === "mouse") point(null);
    letters?.touch(0, 0, 0);
    thread?.touch(0, 0, false);
    moon?.touch(0, 0, false);
    wake();
  };
  const onScroll = () => {
    // Di bawah kursor labelnya dicarikan tempat baru, yang disentuh jari hilang begitu halamannya digulir.
    if (probe || (greeting < 0 && Math.abs(window.scrollY - seenAt) > 30)) point(null);
    wake();
  };
  const onSwap = () => {
    view = phone.matches ? PHONE : WIDE;
    const turn = round;
    if (live) void takeView(turn).then(wake, () => {});
  };
  /** Tulisan dan gambar diamnya tampil lagi. */
  const dropFigures = () => {
    for (const part of [letters, moon, thread, rose]) part?.close();
    letters = moon = thread = rose = null;
  };
  const onLost = (event: Event) => {
    event.preventDefault();
    round++;
    live = false;
    programs = null;
    dropFigures();
    point(null);
    named = null;
    sign.style.opacity = "0";
    onLive(false);
  };
  const onRestored = () => void start();

  const resizes = new ResizeObserver(() => {
    measure();
    wake();
  });
  resizes.observe(canvas);
  resizes.observe(page);
  const unwatch = onPlaying(() => {
    if (isPlaying()) return wake();
    greeting = -1;
    onLeave();
  });
  phone.addEventListener("change", onSwap);
  dawnImage?.addEventListener("load", takeDawn);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  void start();

  return () => {
    closed = true;
    halt(step);
    unwatch();
    resizes.disconnect();
    phone.removeEventListener("change", onSwap);
    dawnImage?.removeEventListener("load", takeDawn);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("scroll", onScroll);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    dropFigures();
    onLive(false);
  };
}
