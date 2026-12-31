import {
  buildProgram,
  cloudTexture,
  COVER,
  fibreTexture,
  makeTexture,
  rampTexture,
  rgb,
  seeded,
  type Program,
} from "./gl";
import { unwound } from "./intro";
import {
  ambient,
  budget,
  clamp,
  ease,
  halt,
  isPlaying,
  lean,
  moveSpring,
  onPlaying,
  run,
  springAt,
  stirring,
} from "./motion";
import { LANES, PLANET, RAMPS, SETTLE, THREAD_FRAGMENT, THREAD_VERTEX } from "./planet-shader";
import type { Project } from "./projects";

type Id = Project["id"];
type Vec = [number, number, number];

type Nature = {
  /** Jari-jari bagian yang bisa diputar, dalam lebar gambar planetnya. */
  radius: number;
  roll: number;
  tip: number;
  /** Putaran sendirinya, radian per detik. Positif berarti permukaannya bergerak ke kiri. */
  idle: number;
  /** Putaran saat pertama terlihat. */
  spin: number;
};

const NATURE: Record<Id, Nature> = {
  tsunami: { radius: 0.44, roll: 0.3, tip: -0.38, idle: -0.11, spin: 0 },
  // Berputar ke arah cahaya, jadi titik cetaknya membesar sambil bergerak.
  grafika: { radius: 0.44, roll: -0.28, tip: 0.25, idle: 0.075, spin: 0.35 },
  digitask: { radius: 0.4, roll: 0.45, tip: -0.3, idle: -0.2, spin: -0.5 },
  fathanaya: { radius: 0.285, roll: 0.36, tip: -0.34, idle: -0.13, spin: 0 },
};

/** Ruang di sekeliling gambar planet untuk serat dan selendang yang keluar dari kotaknya, dalam lebar gambar. */
const ROOM = 0.16;
/** Titik di sepanjang benang DIGITASK, dan sejauh mana tetangganya ikut menentukan arah tepinya. */
const BEADS = 220;
const BEND = 0.12;
/** Tiap ruas benangnya dibaca dari dua titik: letak dan arah sisinya di sini, lalu di titik berikutnya. */
const BEAD = ["aHere", "aSide", "aNext", "aTurn"];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const unit = (v: Vec): Vec => {
  const size = Math.hypot(...v) || 1;
  return [v[0] / size, v[1] / size, v[2] / size];
};

/** Arah pandang ke badan planet: dimiringkan, ditundukkan, lalu diputar pada porosnya. */
function posture(roll: number, tip: number, spin: number) {
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
  const [ct, st] = [Math.cos(tip), Math.sin(tip)];
  const [cs, ss] = [Math.cos(spin), Math.sin(spin)];
  const x: Vec = [cr * cs + sr * st * ss, -sr * cs + cr * st * ss, ct * ss];
  const y: Vec = [sr * ct, cr * ct, -st];
  const z: Vec = [-cr * ss + sr * st * cs, sr * ss + cr * st * cs, ct * cs];
  return { x, y, z, columns: [0, 1, 2].flatMap((i) => [x[i], y[i], z[i]]) };
}
const turn = ({ x, y, z }: ReturnType<typeof posture>, v: Vec): Vec =>
  [x, y, z].map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]) as Vec;

export type PlanetStage = {
  canvas: HTMLCanvasElement;
  /** Memasang planetnya di atas `host`. `surface` adalah bidang yang menerima kursor, sentuhan, dan fokus. */
  mount(host: HTMLElement, surface: HTMLElement): void;
  unmount(host: HTMLElement): void;
};

const stages = new Map<Id, PlanetStage | null>();

/** Planet 3D milik satu proyek. Dibuat sekali dan dipakai lagi waktu kartunya disaring atau dialognya dibuka,
    supaya jumlah konteks WebGL di halaman tidak bertambah. Null kalau browsernya tanpa WebGL 2. */
export function planetOf(id: Id) {
  if (!stages.has(id)) stages.set(id, openPlanet(id));
  return stages.get(id) ?? null;
}

function openPlanet(id: Id): PlanetStage | null {
  const canvas = document.createElement("canvas");
  canvas.className = "planet-live";
  canvas.style.visibility = "hidden";
  const context = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true });
  if (!context) return null;
  const gl = context;
  const nature = NATURE[id];
  const paired = id === "digitask";
  const random = seeded(id.length * 7 + 5);

  let programs: { body: Program; settle: Program; thread?: Program } | null = null;
  let textures: { ramp: WebGLTexture; fibre: WebGLTexture; cloud: WebGLTexture; crater?: WebGLTexture };
  let scene: { frame: WebGLFramebuffer; image: WebGLTexture; wide: number; tall: number } | null = null;
  let thread: { array: WebGLVertexArrayObject; buffer: WebGLBuffer; data: Float32Array } | null = null;
  let ready = false;
  let night: Vec = [0.125, 0.169, 0.353];

  let home: HTMLElement | null = null;
  let surface: HTMLElement | null = null;
  let width = 0;
  let height = 0;
  let corner = "";
  let inView = false;
  let arrival = -1;

  let spin = nature.spin;
  let whirl = 0;
  const tip = springAt(nature.tip);
  const touch = { x: 0, y: 0, power: springAt(0), mouse: false };
  let grab: { id: number; x: number; y: number; far: number; at: number } | null = null;
  let dragged = false;
  let scrolled = 0;
  /** Gempa: titiknya di badan planet, dan umurnya. */
  const quakes: number[][] = [[...turn(posture(0.3, -0.38, 0), unit([0.42, -0.2, 0.88])), 2.4]];
  let calm = 0;
  let struck = { x: 9, y: 9, at: -9 };

  /* Bahan */

  function craters() {
    const [cols, rows] = [92, 46];
    const data = new Uint8Array(cols * rows);
    const holes = Array.from({ length: 26 }, () => {
      const at = unit([random() - 0.5, random() - 0.5, random() - 0.5]);
      return { at, size: 0.07 + random() * 0.19 };
    });
    for (let row = 0; row < rows; row++) {
      const lat = ((row + 0.5) / rows - 0.5) * Math.PI;
      const across = Math.max(3, Math.round(2 * rows * Math.cos(lat)));
      for (let col = 0; col < across; col++) {
        const lon = ((col + 0.5 - 0.5 * (row % 2)) / across - 0.5) * Math.PI * 2;
        const c: Vec = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
        let tone = 0;
        for (const { at, size } of holes) {
          const a = Math.acos(clamp(c[0] * at[0] + c[1] * at[1] + c[2] * at[2], -1, 1)) / size;
          tone += (a < 1 ? -0.26 * (1 - a * a) : 0) + 0.16 * Math.exp(-(((a - 1.05) / 0.16) ** 2));
        }
        data[row * cols + col] = clamp(tone * 0.5 + 0.5, 0, 1) * 255;
      }
    }
    const texture = makeTexture(gl, { nearest: true });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    return texture;
  }

  function prepare() {
    ready = false;
    scene = null;
    programs = {
      body: buildProgram(gl, id, COVER, PLANET[id]),
      settle: buildProgram(gl, "tata letak planet", COVER, SETTLE),
      ...(paired && { thread: buildProgram(gl, "benang", THREAD_VERTEX, THREAD_FRAGMENT, BEAD) }),
    };
    textures = {
      ramp: rampTexture(gl, RAMPS[id]),
      fibre: fibreTexture(gl),
      cloud: cloudTexture(gl),
      ...(id === "grafika" && { crater: craters() }),
    };
    if (!programs.thread) return;
    const array = gl.createVertexArray();
    const buffer = gl.createBuffer();
    const data = new Float32Array(BEADS * 7);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (const i of BEAD.keys()) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4 - (i % 2), gl.FLOAT, false, 28, [0, 16, 28, 44][i]);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    thread = { array, buffer, data };
  }

  /** Kanvas tersembunyi tempat planet dan seratnya jadi dulu, sebelum dipindah ke layar sambil memudar masuk. */
  function fitScene(wide: number, tall: number) {
    if (scene?.wide === wide && scene.tall === tall) return scene;
    if (scene) {
      gl.deleteFramebuffer(scene.frame);
      gl.deleteTexture(scene.image);
    }
    const image = makeTexture(gl);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, wide, tall);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
    scene = { frame, image, wide, tall };
    return scene;
  }

  /* Gerak */

  /** Letak kedua bintang DIGITASK di orbitnya. Yang lebih dekat ke mata terlihat lebih besar. */
  function pair() {
    const [roll, flat] = [0.42, 0.5 + (tip.at - nature.tip) * 0.4 + lean.y.at * 0.05];
    const deep = Math.sqrt(1 - flat * flat);
    const e1: Vec = [Math.cos(roll), Math.sin(roll), 0];
    const e2: Vec = [Math.sin(roll) * flat, -Math.cos(roll) * flat, deep];
    const at = (angle: number, reach: number): Vec => {
      const [c, s] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      return [e1[0] * c + e2[0] * s, e1[1] * c + e2[1] * s, e1[2] * c + e2[2] * s];
    };
    const angle = -spin;
    const shift: Vec = [-0.025, -0.005, 0];
    const move = (v: Vec): Vec => [v[0] + shift[0], v[1] + shift[1], v[2] + shift[2]];
    const big = move(at(angle + Math.PI, 0.56 * 0.36));
    const small = move(at(angle, 0.56 * 0.64));
    return { at, angle, big, small, near: (z: number) => 1 + z * 0.4 };
  }

  function weave({ at, angle, big, small, near }: ReturnType<typeof pair>) {
    const { data } = thread!;
    const [ra, rb] = [0.27 * near(big[2]), 0.128 * near(small[2])];
    const plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    // Berangkat dari balik bintang besar, lalu berpilin mengecil di sekitar yang kecil.
    const start = angle + Math.PI - 0.62;
    const spiral = (t: number) => {
      const way = t * 2.3 * Math.PI;
      return plus(small, at(start - way, rb * 1.85 * Math.exp(-way * 0.086)));
    };
    const p0 = plus(big, at(angle + 0.62, ra * 0.35));
    const p1 = plus(p0, at(angle + 0.62, 0.26));
    const p3 = spiral(0);
    const p2 = plus(p3, at(start + Math.PI / 2, 0.15));
    const points: Vec[] = [];
    for (let i = 0; i < BEADS; i++) {
      const t = i / 80;
      if (i >= 80) points.push(spiral((i - 80) / (BEADS - 81)));
      else {
        const s = 1 - t;
        const [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
        points.push([0, 1, 2].map((k) => a * p0[k] + b * p1[k] + c * p2[k] + d * p3[k]) as Vec);
      }
    }
    const lengths = [0];
    for (let i = 1; i < BEADS; i++) {
      const [a, b] = [points[i - 1], points[i]];
      lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    const marks = [0, 0.14, 0.3, 0.55, 0.8, 1];
    const widths = [0.15, 0.104, 0.062, 0.047, 0.036, 0.022];
    const sides: [number, number][] = [];
    for (let i = 0; i < BEADS; i++) {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(BEADS - 1, i + 1)]];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const size = Math.hypot(dx, dy);
      // Saat benangnya lurus menghadap mata, arah sisinya diambil dari titik sebelumnya.
      sides.push(size > 0.0006 ? [-dy / size, dx / size] : (sides[i - 1] ?? [0, 1]));
    }
    let first = 1;
    for (let i = 0; i < BEADS; i++) {
      const u = lengths[i] / lengths[BEADS - 1];
      // Arah sisinya dirata-ratakan dengan tetangganya. Di tikungan tajam rata-ratanya memendek, jadi pitanya
      // menyempit dan tepi dalamnya tidak kusut.
      while (lengths[first] < lengths[i] - BEND) first++;
      const side = [0, 0];
      let all = 0;
      for (let j = first; j < BEADS && lengths[j] < lengths[i] + BEND; j++) {
        const share = (1 - Math.abs(lengths[j] - lengths[i]) / BEND) * (lengths[j] - lengths[j - 1]);
        side[0] += sides[j][0] * share;
        side[1] += sides[j][1] * share;
        all += share;
      }
      const k = Math.max(1, marks.findIndex((mark) => mark >= u));
      const wide =
        mix(widths[k - 1], widths[k], (u - marks[k - 1]) / (marks[k] - marks[k - 1])) *
        near(points[i][2]) *
        1.25;
      data.set([...points[i], u, (side[0] / all) * wide, (side[1] / all) * wide, wide], i * 7);
    }
  }

  function strike(x: number, y: number) {
    const r = nature.radius;
    const reach = Math.hypot(x, y) / r;
    if (reach > 0.97) return;
    const seen: Vec = [x / r, y / r, Math.sqrt(1 - reach * reach)];
    const body = posture(nature.roll, tip.at, spin);
    if (quakes.length >= 4) quakes.shift();
    quakes.push([...turn(body, seen), 0]);
    calm = 0;
  }

  function draw() {
    if (!home || !width || !programs) return;
    const density = Math.min(window.devicePixelRatio, 2) * budget.quality;
    const [boxWide, boxTall] = [width * (1 + 2 * ROOM), height + 2 * ROOM * width];
    const sharp = Math.min(density, 1500 / boxWide);
    const [wide, tall] = [Math.round(boxWide * sharp), Math.round(boxTall * sharp)];
    if (canvas.width !== wide || canvas.height !== tall) {
      canvas.width = wide;
      canvas.height = tall;
    }
    const { frame, image } = fitScene(wide, tall);
    const come = arrival < 0 ? 0 : 1 - (1 - Math.min(arrival, 1)) ** 3;
    const size = width * mix(0.5, 1, come);
    const x = boxWide / 2 + lean.x.at * -0.012 * width;
    const y = boxTall / 2 + lean.y.at * -0.01 * width + (1 - come) * width * 0.1;
    const time = ambient.time;
    const body = posture(nature.roll + lean.x.at * 0.05, tip.at + lean.y.at * 0.1, spin + lean.x.at * 0.16);

    const bind = ({ at }: Program) => {
      gl.uniform4f(at("uFrame"), x, y, size, wide / boxWide);
      gl.uniform1f(at("uTall"), tall);
      gl.uniformMatrix3fv(at("uBody"), false, body.columns);
      gl.uniform3f(at("uTouch"), touch.x, touch.y, touch.power.at);
      gl.uniform1f(at("uTime"), time);
      gl.uniform3fv(at("uNight"), night);
      const units = [textures.ramp, textures.fibre, textures.cloud, textures.crater];
      units.forEach((texture, i) => {
        if (!texture) return;
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(i === 2 ? gl.TEXTURE_3D : gl.TEXTURE_2D, texture);
        gl.uniform1i(at(["uRamp", "uFibre", "uCloud", "uCrater"][i]), i);
      });
    };

    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, wide, tall);
    gl.clearColor(...night, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(programs.body.id);
    bind(programs.body);
    const { at } = programs.body;
    if (id === "tsunami") {
      const list = Array.from({ length: 4 }, (_, i) => quakes[i] ?? [0, 0, 1, -1]);
      gl.uniform4fv(at("uQuake"), list.flat());
    }
    if (id === "fathanaya") {
      const roll = nature.roll + 0.06 * Math.sin(time * 0.31) + lean.x.at * 0.05;
      const open = clamp(
        0.33 + 0.05 * Math.sin(time * 0.23 + 1) - (tip.at - nature.tip) * 0.7 - lean.y.at * 0.07, 0.12, 0.92,
      );
      const rest = Math.sqrt(1 - open * open);
      gl.uniform3f(at("uRing"), -Math.sin(roll) * rest, Math.cos(roll) * rest, open);
      gl.uniform1f(at("uFlutter"), touch.power.at * 0.8 + Math.min(0.7, Math.abs(whirl) * 0.2));
    }
    if (paired) {
      const place = pair();
      const { big, small, near } = place;
      const stars = (program: Program) => {
        gl.uniform4f(program.at("uBig"), ...big, 0.27 * near(big[2]));
        gl.uniform4f(program.at("uSmall"), ...small, 0.128 * near(small[2]));
      };
      stars(programs.body);
      gl.uniformMatrix3fv(at("uSpin"), false, posture(-0.5, -0.3, spin * 1.7 + 1).columns);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      weave(place);
      gl.useProgram(programs.thread!.id);
      bind(programs.thread!);
      stars(programs.thread!);
      gl.uniform2f(programs.thread!.at("uRoom"), boxWide, boxTall);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(thread!.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, thread!.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, thread!.data);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (LANES + 1) * 2, BEADS - 1);
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    } else gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, image);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(programs.settle.id);
    gl.uniform1i(programs.settle.at("uPlanet"), 0);
    gl.uniform3fv(programs.settle.at("uNight"), night);
    gl.uniform1f(programs.settle.at("uShow"), ease(0, 0.35, arrival));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const step = (dt: number) => {
    if (!home || gl.isContextLost()) return false;
    if (!ready) {
      if (!programs || !Object.values(programs).every((program) => program.ready())) return true;
      ready = true;
      // Kalau planetnya sudah telanjur terlihat, gambar diamnya langsung diganti di tempat.
      if (!isPlaying() || home.getBoundingClientRect().top < window.innerHeight * 0.7) arrival = 1;
      measure();
      settle();
      draw();
      canvas.style.visibility = "";
      home.dataset.live = "";
    }
    if (!inView || !width) return false;
    const { pace } = ambient;
    if (arrival < 0 && !isPlaying()) arrival = 1;
    if (arrival < 1) {
      const { top, height: tall } = home.getBoundingClientRect();
      if (arrival < 0 && top + tall * 0.3 < window.innerHeight) {
        arrival = 0;
        whirl = Math.sign(nature.idle) * 3.2;
      }
      if (arrival >= 0) arrival = Math.min(1, arrival + dt / 1.7);
    }

    const pushed = clamp(window.scrollY - scrolled, -120, 120);
    scrolled = window.scrollY;
    if (pace > 0.5) whirl += pushed * 0.0016 * Math.sign(nature.idle);
    if (grab) whirl *= Math.exp(-dt / 0.09);
    else {
      whirl += (nature.idle * pace - whirl) * (1 - Math.exp(-dt / (isPlaying() ? 0.95 : 0.35)));
      if (!pace && Math.abs(whirl) < 0.002) whirl = 0;
      spin += whirl * dt;
    }
    const tipping = moveSpring(tip, dt, 0.5, 0.5);
    const touching = moveSpring(touch.power, dt, 1.1, 0.9);

    for (const quake of quakes) quake[3] += dt * (pace || (touch.power.at > 0.01 ? 1 : 0));
    calm += dt * pace;
    if (id === "tsunami" && calm > 5.2) {
      const [way, reach] = [random() * Math.PI * 2, 0.12 + random() * 0.18];
      strike(Math.cos(way) * reach, Math.sin(way) * reach);
    }
    settle();
    draw();
    return isPlaying() || stirring() || arrival < 1 || Boolean(grab) || whirl !== 0 || tipping || touching;
  };
  const wake = () => run(step);

  function measure() {
    if (!home) return;
    width = home.clientWidth;
    height = home.clientHeight;
    canvas.style.width = `${width * (1 + 2 * ROOM)}px`;
    canvas.style.height = `${height + 2 * ROOM * width}px`;
    corner = "";
    const tone = getComputedStyle(document.documentElement).getPropertyValue("--night").trim();
    const [soft, deep] = ["#202b5a", tone || "#1a2550"].map(rgb);
    night = canvas.closest("dialog") ? deep : soft;
  }

  /** Menaruh kanvasnya tepat di atas kotak gambarnya. */
  function settle() {
    const from = canvas.offsetParent?.getBoundingClientRect();
    if (!home || !from) return;
    const { left, top } = home.getBoundingClientRect();
    const spare = ROOM * width;
    const place = `${(left - from.left - spare).toFixed(1)}px ${(top - from.top - spare).toFixed(1)}px`;
    if (place !== corner) canvas.style.translate = corner = place;
  }

  /* Pengunjung */

  /** Letak kursor di gambar planet: pusatnya nol, y ke atas. */
  const locate = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const box = home!.getBoundingClientRect();
    return {
      x: (clientX - box.left - box.width / 2) / box.width,
      y: -(clientY - box.top - box.height / 2) / box.width,
    };
  };
  const over = ({ x, y }: { x: number; y: number }) => Math.hypot(x, y) < nature.radius * 1.08;

  const follow = ({ x, y }: { x: number; y: number }) => {
    touch.x = x;
    touch.y = y;
  };
  const release = () => {
    touch.power.to = 0;
  };

  const onMove = (event: PointerEvent) => {
    if (!home || !width) return;
    const at = locate(event);
    if (grab?.id === event.pointerId) {
      const reach = nature.radius * width;
      const dx = event.clientX - grab.x;
      const dy = event.clientY - grab.y;
      const time = Math.max(0.004, (event.timeStamp - grab.at) / 1000);
      grab = { ...grab, x: event.clientX, y: event.clientY, at: event.timeStamp, far: grab.far + Math.hypot(dx, dy) };
      if (grab.far > 6 && !dragged) {
        dragged = true;
        surface!.dataset.held = "";
        (event.target as Element).setPointerCapture?.(event.pointerId);
      }
      if (dragged) {
        spin -= dx / reach;
        whirl = mix(whirl, clamp(-dx / reach / time, -14, 14), 0.5);
        tip.at = tip.to = clamp(tip.at - (dy / reach) * 0.8, nature.tip - 1, nature.tip + 1);
        tip.speed = 0;
      }
    }
    if (event.pointerType === "mouse") {
      surface!.toggleAttribute("data-over", over(at));
      if (isPlaying() || grab) {
        follow(at);
        touch.power.to = over(at) ? 1 : 0;
        const moved = Math.hypot(at.x - struck.x, at.y - struck.y);
        if (id === "tsunami" && !dragged && moved > 0.13 && event.timeStamp - struck.at > 420) {
          struck = { ...at, at: event.timeStamp };
          strike(at.x, at.y);
        }
      }
    }
    wake();
  };
  const onDown = (event: PointerEvent) => {
    dragged = false;
    if (!home || event.button !== 0) return;
    const at = locate(event);
    if (!over(at)) return;
    grab = { id: event.pointerId, x: event.clientX, y: event.clientY, far: 0, at: event.timeStamp };
    if (id === "tsunami" && isPlaying()) strike(at.x, at.y);
    if (event.pointerType !== "mouse") {
      follow(at);
      touch.power.to = 1;
    }
    wake();
  };
  const onUp = (event: PointerEvent) => {
    if (grab?.id !== event.pointerId) return;
    if (event.timeStamp - grab.at > 90) whirl = 0;
    grab = null;
    tip.to = nature.tip;
    delete surface!.dataset.held;
    if (event.pointerType !== "mouse") touch.power.to = 0;
    wake();
  };
  // Memutar planet tidak boleh sekaligus membuka proyeknya.
  const onClick = (event: MouseEvent) => {
    if (!dragged) return;
    dragged = false;
    event.preventDefault();
    event.stopPropagation();
  };
  const onLeave = () => {
    surface?.removeAttribute("data-over");
    release();
    wake();
  };
  const onFocus = (event: FocusEvent) => {
    if (!isPlaying() || !(event.target as Element).matches(":focus-visible")) return;
    follow({ x: 0, y: 0 });
    touch.power.to = 1;
    whirl += nature.idle * 9;
    if (id === "tsunami") strike(0.02, 0.02);
    wake();
  };
  const onScroll = () => void (inView && wake());

  const resizes = new ResizeObserver(() => {
    measure();
    wake();
  });
  const views = new IntersectionObserver(
    (entries) => {
      inView = entries.at(-1)!.isIntersecting;
      scrolled = window.scrollY;
      if (inView) wake();
    },
    { rootMargin: "80px" },
  );

  const events: [string, EventListener, AddEventListenerOptions?][] = [
    ["pointermove", onMove as EventListener],
    ["pointerdown", onDown as EventListener],
    ["pointerup", onUp as EventListener],
    ["pointercancel", onUp as EventListener],
    ["pointerleave", onLeave],
    ["click", onClick as EventListener, { capture: true }],
    ["focusin", onFocus as EventListener],
    ["focusout", onLeave],
  ];

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    ready = false;
    halt(step);
    // Kanvas yang kehilangan kartu grafisnya tampil sebagai kotak putih.
    canvas.style.visibility = "hidden";
    if (home) delete home.dataset.live;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    prepare();
    wake();
  });
  onPlaying(() => {
    release();
    wake();
  });
  void unwound().then(() => programs ?? prepare());

  const layer = document.getElementById("planets")!;
  const stage: PlanetStage = {
    canvas,
    mount(host, area) {
      if (home) {
        // Planetnya sedang pergi, jadi gambar diamnya tidak boleh muncul menggantikan.
        home.dataset.away = "";
        stage.unmount(home);
      }
      delete host.dataset.away;
      home = host;
      surface = area;
      // Di dialog kanvasnya harus ikut masuk, karena dialog berada di atas segalanya.
      (host.closest("dialog") ? area : layer).append(canvas);
      if (ready) host.dataset.live = "";
      for (const [name, handler, options] of events) area.addEventListener(name, handler, options);
      window.addEventListener("scroll", onScroll, { passive: true });
      resizes.observe(host);
      // Menyaring proyek menggeser kartunya tanpa mengubah ukurannya.
      resizes.observe(document.getElementById("page")!);
      views.observe(host);
      measure();
      settle();
      wake();
    },
    unmount(host) {
      if (home !== host) return;
      for (const [name, handler, options] of events) surface!.removeEventListener(name, handler, options);
      window.removeEventListener("scroll", onScroll);
      resizes.disconnect();
      views.disconnect();
      halt(step);
      surface!.removeAttribute("data-over");
      surface!.removeAttribute("data-held");
      delete host.dataset.live;
      canvas.remove();
      grab = null;
      home = surface = null;
    },
  };
  return stage;
}
