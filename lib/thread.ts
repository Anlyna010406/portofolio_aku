import { buildProgram, rgb } from "./gl";
import { ambient, clamp, ease, isPlaying, lean, moveSpring, springAt, type Spring } from "./motion";

/** Bentuk tiap jenis pengalaman: jari-jari maniknya (px CSS) dan urutan warnanya di shader. */
const KINDS: Record<string, { look: number; size: number }> = {
  Pekerjaan: { look: 0, size: 11 },
  Organisasi: { look: 1, size: 8.5 },
  Sertifikat: { look: 2, size: 6.5 },
};
const COMET = { look: 3, size: 3.4 };

/** Paling banyak manik di benangnya, helai seratnya, dan ruas tiap helai. */
const BEADS = 16;
const STRANDS = 3;
const PARTS = 150;
/** Jarak mata, px CSS. */
const EYE = 620;
/** Lilitannya dilihat sedikit dari atas. */
const TILT = 0.12;
/** Garis baca: sejauh ini dari atas layar, dalam tinggi layar. */
const LINE = 0.42;
/** Benangnya mulai sedikit di atas manik pertama dan masih berlanjut setelah manik terakhir, px CSS. */
const [LEAD, TAIL] = [70, 190];

/* Letak di benang: `s` jarak ke bawah dari manik pertama. */
const COIL = `
uniform vec4 uView;     // lebar dan tinggi layar, piksel per px CSS, s di tepi atas layar
uniform vec2 uEye;
uniform vec4 uCoil;     // poros di layar, jari-jari, radian per px, putarannya
vec2 show(vec3 p) {
  vec2 at = vec2(p.x, p.y - uView.w - (p.z - uCoil.y) * ${TILT});
  return uEye + (at - uEye) * ${EYE}.0 / (${EYE}.0 - p.z);
}
vec4 clip(vec2 at) {
  return vec4(at / uView.xy * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

const THREAD_VERTEX = `#version 300 es
precision highp float;
${COIL}
uniform vec4 uSpan;     // s ruas pertama dan terakhir yang digambar, lalu kedua ujung benangnya
uniform vec4 uComet;    // s kometnya, kuatnya, waktu, seluruh benang menyala (0 sampai 1)
uniform float uBeads[${BEADS}];
out vec2 vSide;         // jarak ke tengah garis dan setengah tebalnya, px CSS
out vec4 vTint;

vec3 coil(float s, float strand) {
  float gap = 1e3;
  for (int i = 0; i < ${BEADS}; i++) gap = min(gap, abs(s - uBeads[i]));
  // Seratnya mengurai di antara dua manik dan merapat lagi di tiap maniknya.
  float loose = smoothstep(4.0, 80.0, gap) * (strand - 1.0);
  float sway = s * 0.02 + strand * 2.1 + uComet.z * 0.4;
  float turn = s * uCoil.z + uCoil.w + 0.20 * loose * sin(sway);
  float reach = uCoil.y * (1.0 + 0.13 * loose * cos(sway * 0.83));
  return vec3(uCoil.x + sin(turn) * reach, s, cos(turn) * reach);
}

void main() {
  float strand = float(gl_InstanceID % ${STRANDS});
  float part = float(gl_InstanceID / ${STRANDS} + (gl_VertexID >> 1)) / ${PARTS}.0;
  float s = mix(uSpan.x, uSpan.y, part);
  vec3 p = coil(s, strand);
  vec2 at = show(p);
  vec2 way = normalize(show(coil(s + 2.0, strand)) - show(coil(s - 2.0, strand)));
  float front = p.z / uCoil.y * 0.5 + 0.5;

  float done = max(uComet.w, smoothstep(6.0, -26.0, s - uComet.x));
  float trail = uComet.y * exp(-max(uComet.x - s, 0.0) / 90.0) * step(s, uComet.x);
  vSide.y = 0.42 + 0.34 * front + 0.5 * trail * front;
  vSide.x = (float(gl_VertexID & 1) * 2.0 - 1.0) * (vSide.y + 1.0);
  vec3 color = mix(vec3(0.53, 0.50, 0.78), vec3(1.0, 0.86, 0.88), front);
  color = mix(vec3(0.55, 0.60, 0.82), color, done) + trail * vec3(0.10, 0.12, 0.12);
  float alpha = mix(0.24, 0.84, front * front) * mix(0.55, 1.0, done) + 0.35 * trail;
  alpha *= smoothstep(uSpan.z, uSpan.z + ${LEAD}.0, s) * smoothstep(uSpan.w, uSpan.w - ${TAIL}.0, s);
  vTint = vec4(color, min(alpha, 1.0));
  gl_Position = clip(at + vec2(way.y, -way.x) * vSide.x);
}`;

const THREAD_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uView;
in vec2 vSide;
in vec4 vTint;
out vec4 frag;
void main() {
  float a = clamp((vSide.y - abs(vSide.x)) * uView.z + 0.5, 0.0, 1.0) * vTint.a;
  frag = vec4(min(vTint.rgb, 1.0) * a, a);
}`;

const BEAD_VERTEX = `#version 300 es
precision highp float;
${COIL}
uniform vec4 uBead[${BEADS + 1}];   // s, jari-jari, warna, dan seberapa menyala
uniform vec2 uMood[${BEADS + 1}];   // sedang dibaca (0 sampai 1), dan putaran cincinnya
out vec2 vAt;
flat out vec4 vBead;    // jari-jari di layar, warna, menyala, sedang dibaca
flat out float vSpin;
flat out float vFront;
void main() {
  vec4 bead = uBead[gl_InstanceID];
  vec2 mood = uMood[gl_InstanceID];
  float turn = bead.x * uCoil.z + uCoil.w;
  vec3 p = vec3(uCoil.x + sin(turn) * uCoil.y, bead.x, cos(turn) * uCoil.y);
  float size = bead.y * ${EYE}.0 / (${EYE}.0 - p.z);
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vAt = corner * vec2(1.0, -1.0) * 4.0;
  vBead = vec4(size, bead.zw, mood.x);
  vSpin = mood.y;
  vFront = p.z / uCoil.y * 0.5 + 0.5;
  gl_Position = clip(show(p) + corner * 4.0 * size);
}`;

/** Bola mutiara kecil. Yang berjenis organisasi memakai cincin, seperti planetnya. */
const BEAD_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uView;
uniform vec3 uSun;
uniform vec3 uTones[4];
in vec2 vAt;
flat in vec4 vBead;
flat in float vSpin;
flat in float vFront;
out vec4 frag;
void main() {
  vec3 tone = uTones[int(vBead.y)];
  float awake = clamp(vBead.z, 0.0, 1.0), reach = length(vAt);
  float px = 1.0 / (vBead.x * uView.z);
  float glow = exp(-reach * reach * 0.42) - 0.0012;
  if (vBead.y > 2.5) {
    // Komet: inti putih dengan pendar.
    float core = smoothstep(1.0, 0.25, reach);
    frag = vec4(mix(tone, vec3(1.0), 0.4) * (core + glow * 0.75) * awake, core * awake);
    return;
  }

  float cover = clamp((1.0 - reach) / px + 0.5, 0.0, 1.0);
  vec3 n = vec3(vAt, sqrt(max(1.0 - reach * reach, 0.0)));
  float light = dot(n, uSun) * 0.5 + 0.5;
  vec3 color = mix(tone * vec3(0.38, 0.30, 0.56), tone, smoothstep(0.18, 0.80, light));
  color += 0.06 * cos(6.2832 * (n.x * 0.6 + n.y * 0.5 + vec3(0.0, 0.33, 0.67)));
  float rim = pow(1.0 - n.z, 2.6);
  color = mix(color, vec3(1.0, 0.82, 0.90) * mix(0.5, 1.1, light), rim * 0.55);
  color += pow(max(dot(reflect(vec3(0.0, 0.0, -1.0), n), uSun), 0.0), 26.0) * 0.8;
  vec3 asleep = vec3(0.45, 0.48, 0.78) * (0.35 + 0.75 * light);
  color = mix(asleep, color, awake) * mix(0.62, 1.0, vFront);
  vec4 ball = vec4(min(color, 1.0) * cover, cover);

  if (vBead.y > 0.5 && vBead.y < 1.5) {
    vec3 axis = normalize(vec3(0.40 * cos(vSpin), 0.86, 0.34 + 0.16 * sin(vSpin)));
    float z = -dot(axis.xy, vAt) / axis.z;
    float far = length(vec3(vAt, z)), soft = max(fwidth(far), 1e-3);
    float ring = clamp((far - 1.52) / soft + 0.5, 0.0, 1.0) * clamp((2.05 - far) / soft + 0.5, 0.0, 1.0);
    ring *= 0.92 * mix(0.5, 1.0, awake);
    vec3 band = mix(asleep * 1.3, mix(tone, vec3(1.0), 0.25), awake) * mix(0.55, 1.0, smoothstep(-1.6, 1.6, z));
    vec4 layer = vec4(band * ring, ring);
    ball = z > 0.0 ? layer + ball * (1.0 - layer.a) : ball + layer * (1.0 - ball.a);
  }
  glow *= awake * (0.16 + 0.34 * vBead.w) * mix(0.5, 1.0, vFront);
  frag = ball + vec4(tone * glow, 0.0) * (1.0 - ball.a);
}`;

type Bead = { s: number; look: number; size: number; awake: Spring; spin: number };

/** Perjalanan sebagai manik di benang sutra yang melilit poros lajurnya. Lilitannya ikut berputar dengan gulirannya,
    jadi manik di garis baca selalu menghadap depan. Garis bacanya ikut kursor kalau kursornya sedang di bagian
    ini, dan sebuah komet menyusuri benangnya sampai ke sana sambil menyalakan manik yang dilewatinya. */
export function openThread(gl: WebGL2RenderingContext, host: HTMLElement) {
  const programs = {
    thread: buildProgram(gl, "benang", THREAD_VERTEX, THREAD_FRAGMENT),
    bead: buildProgram(gl, "manik", BEAD_VERTEX, BEAD_FRAGMENT),
  };
  const style = getComputedStyle(document.documentElement);
  const tones = ["--chalk", "--rose", "--denim", "--chalk"].flatMap((name) => rgb(style.getPropertyValue(name).trim()));
  let beads: Bead[] = [];
  let first = 0;
  let last = 0;
  let axis = 0;
  let reach = 1;
  let winding = 0.01;
  let turn: number | null = null;
  let live = false;
  const line = springAt(LINE);
  const comet = springAt(0);
  const push = springAt(0);
  const hand = { x: 0, y: 0, on: false };

  const near = (y: number) => {
    const s = y + window.scrollY - first;
    return s > -120 && s < last + 120;
  };

  return {
    measure() {
      const scroll = window.scrollY;
      const lane = host.querySelector(".journey-lane")!.getBoundingClientRect();
      const small = lane.width < 110;
      axis = lane.left + lane.width / 2;
      reach = lane.width / 2 - (small ? 11 : 19);
      winding = (Math.PI * 2) / (small ? 430 : 580);
      const places = [...host.querySelectorAll<HTMLElement>("li")].slice(0, BEADS).map((entry) => ({
        y: entry.getBoundingClientRect().top + scroll + 14,
        ...(KINDS[entry.dataset.kind!] ?? KINDS.Sertifikat),
      }));
      first = places[0].y;
      last = places[places.length - 1].y - first;
      beads = places.map(({ y, look, size }, i) => ({
        awake: beads[i]?.awake ?? springAt(0),
        spin: beads[i]?.spin ?? i * 1.7,
        s: y - first,
        look,
        size: size * (small ? 0.84 : 1),
      }));
    },
    seen(height: number) {
      if (!beads.length || !programs.thread.ready() || !programs.bead.ready()) return false;
      if (!live) {
        // Sejak sebelum terlihat, supaya browser tidak ikut melukis rasi diamnya.
        live = true;
        host.dataset.live = "";
      }
      const top = window.scrollY - first;
      return top < last + TAIL && top + height > -LEAD;
    },
    /** Kursor di layar. Disapukan melewati lajurnya, lilitannya ikut terdorong. */
    touch(x: number, y: number, on: boolean) {
      if (on && hand.on && Math.abs(x - axis) < reach * 1.7 && near(y))
        push.speed = clamp(push.speed + clamp(x - hand.x, -60, 60) * 0.045, -9, 9);
      if (on) [hand.x, hand.y] = [x, y];
      hand.on = on;
    },
    /** Mengembalikan true selama masih bergerak. */
    step(dt: number, height: number) {
      const playing = isPlaying();
      const { pace } = ambient;
      line.to = playing && hand.on && near(hand.y) ? clamp(hand.y / height, 0.08, 0.92) : LINE;
      const reading = moveSpring(line, dt, 0.8, 1);
      const at = window.scrollY + line.at * height - first;
      const goal = -at * winding;
      turn ??= goal;
      // Saat dijeda, lilitannya diam di halaman dan ikut tergulir seperti gambar.
      if (playing) turn += (goal - turn) * (1 - Math.exp(-dt / 0.14));
      comet.to = clamp(at, -LEAD, last + TAIL) / 100;
      const flying = moveSpring(comet, dt, 1.1, 0.85);
      const swinging = moveSpring(push, dt, 0.32, 0.28);
      let moving = reading || flying || swinging || (playing && Math.abs(goal - turn) > 1e-3);
      for (const bead of beads) {
        const lit = !playing || comet.at * 100 > bead.s - 3;
        bead.awake.to = lit ? 1 : 0;
        if (moveSpring(bead.awake, dt, lit ? 1.5 : 1.1, lit ? 0.36 : 1)) moving = true;
        bead.spin += dt * pace * (0.5 + 1.6 * Math.exp(-(((bead.s - at) / 80) ** 2)));
      }
      return moving || pace > 0;
    },
    draw({ width, height, density }: { width: number; height: number; density: number }) {
      const { thread, bead } = programs;
      if (turn === null) return;
      const { pace, time } = ambient;
      const top = window.scrollY - first;
      const at = top + line.at * height;
      const eye = [axis + lean.x.at * 60, line.at * height + lean.y.at * 40];
      const swing = turn + push.at + 0.2 * Math.sin(time * 0.5) * pace;
      const flight = comet.at * 100;
      const power = pace * ease(-LEAD, 0, flight) * (1 - ease(last + TAIL * 0.3, last + TAIL, flight));
      const pose = (at: (name: string) => WebGLUniformLocation | null) => {
        gl.uniform4f(at("uView"), width, height, density, top);
        gl.uniform2f(at("uEye"), eye[0], eye[1]);
        gl.uniform4f(at("uCoil"), axis, reach, winding, swing);
      };

      gl.bindVertexArray(null);
      gl.useProgram(thread.id);
      pose(thread.at);
      const [from, to] = [Math.max(-LEAD, top - 60), Math.min(last + TAIL, top + height + 60)];
      gl.uniform4f(thread.at("uSpan"), from, to, -LEAD, last + TAIL);
      gl.uniform4f(thread.at("uComet"), flight, power, time, 1 - pace);
      gl.uniform1fv(thread.at("uBeads"), Array.from({ length: BEADS }, (_, i) => beads[i]?.s ?? -1e4));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, STRANDS * PARTS);

      const shown = beads
        .filter(({ s }) => s > top - 80 && s < top + height + 80)
        .map(({ s, look, size, awake, spin }) => {
          const read = Math.exp(-(((s - at) / 70) ** 2)) * pace;
          return { s, look, awake: awake.at, spin, read, size: size * (0.66 + 0.34 * awake.at) * (1 + 0.24 * read) };
        });
      if (power > 0.01) shown.push({ s: flight, ...COMET, awake: power, spin: 0, read: 0 });
      if (shown.length) {
        gl.useProgram(bead.id);
        pose(bead.at);
        const sun = [-0.55 + lean.x.at * 0.6, 0.62 - lean.y.at * 0.5, 0.62];
        const bright = Math.hypot(...sun);
        gl.uniform3fv(bead.at("uSun"), sun.map((part) => part / bright));
        gl.uniform3fv(bead.at("uTones"), tones);
        gl.uniform4fv(bead.at("uBead"), shown.flatMap(({ s, size, look, awake }) => [s, size, look, awake]));
        gl.uniform2fv(bead.at("uMood"), shown.flatMap(({ read, spin }) => [read, spin]));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, shown.length);
      }
    },
    /** Rasi yang digambar dengan HTML tampil lagi. */
    close() {
      delete host.dataset.live;
    },
  };
}
