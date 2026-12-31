import { buildProgram, COVER, makeTexture } from "./gl";
import { pourGlass, type GlassLook } from "./glass";
import { FRAGMENT } from "./glass-shader";
import { ambient, clamp, ease, isPlaying, lean, moveSpring, springAt } from "./motion";

/* Bumi dan Venus mengelilingi Matahari dengan lama tahun yang berbeda. Delapan tahun Bumi hampir sama dengan
   tiga belas tahun Venus, jadi garis di antara keduanya menutup jadi bunga berkelopak lima. Dilihat dari samping,
   garis-garis itu berlapis menurut waktu: yang terbaru paling depan, di tempat kedua planetnya sekarang. */
export const EARTH = { year: 365.256, reach: 0.415 };
export const VENUS = { year: 224.701, reach: 0.415 * 0.7233 };
export const DAYS = 8 * EARTH.year;
export const EVERY = 5;
export const LINES = Math.round(DAYS / EVERY);

const GLASS: Omit<GlassLook, "tint"> = { shape: "orb", far: 1.05, milk: 0.22, pearl: 0.08 };
export const EARTH_GLASS: GlassLook = { ...GLASS, tint: [0.72, 0.88, 1] };
export const VENUS_GLASS: GlassLook = { ...GLASS, tint: [1, 0.76, 0.84] };

/** Jarak lapisan tertua ke lapisan terbaru, dalam lebar bunganya. Saat diam lapisannya rapat supaya kelopaknya
    terbaca; waktu ditarik, bunganya mengembang seperti akordeon. */
const DEEP = { rest: 0.09, held: 0.86 };
/** Jarak mata, dalam satuan yang sama. */
const EYE = 2.6;
/** Sikap diamnya: sedikit rebah, supaya kelopaknya terbaca dan lapisannya terlihat. */
const REST = { tip: -0.4, turn: 0.16 };
/** Laju planetnya setelah bunganya selesai, hari per detik. */
const PACE = 26;

const VERTEX = `#version 300 es
precision highp float;
uniform mat3 uBody;
uniform vec4 uView;      // lebar dan tinggi layar, piksel per px CSS, garis yang sudah tergambar
uniform vec3 uStage;     // pusat bunganya di layar dan lebarnya, px CSS
uniform vec4 uPhase;     // putaran Bumi, putaran Venus, umur garis terbaru (0 sampai 1 garis), kedalamannya
out float vSide;
out vec4 vTint;
const float TURN = 6.28318531;
vec3 orbit(float phase, float reach, float age) {
  return vec3(-sin(phase * TURN) * reach, cos(phase * TURN) * reach, (0.5 - age) * uPhase.w);
}
void main() {
  float back = float(gl_InstanceID);
  float age = (back + uPhase.z) / ${LINES}.0;
  vec3 a = uBody * orbit(uPhase.x - back * ${EVERY / EARTH.year}, ${EARTH.reach}, age);
  vec3 b = uBody * orbit(uPhase.y - back * ${EVERY / VENUS.year}, ${VENUS.reach.toFixed(5)}, age);
  vec2 from = uStage.xy + vec2(a.x, -a.y) * uStage.z * ${EYE} / (${EYE} - a.z);
  vec2 to = uStage.xy + vec2(b.x, -b.y) * uStage.z * ${EYE} / (${EYE} - b.z);
  vec2 way = normalize(to - from + 1e-4);
  float end = float(gl_VertexID >> 1);
  vSide = (float(gl_VertexID & 1) * 2.0 - 1.0) * 1.5;
  vec2 at = mix(from, to, end) + vec2(way.y, -way.x) * vSide;
  float near = clamp(mix(a.z, b.z, end) / 0.8 + 0.5, 0.0, 1.0);
  vTint = mix(vec4(0.62, 0.75, 0.89, 0.34), vec4(0.98, 0.74, 0.80, 0.62), end);
  vTint.a *= mix(0.30, 1.0, near) * smoothstep(1.0, 0.86, age) * step(back, uView.w);
  vTint.a += 0.5 * exp(-back * 0.45) * step(back, uView.w);
  gl_Position = vec4(at / uView.xy * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

const LINE = `#version 300 es
precision highp float;
uniform vec4 uView;
in float vSide;
in vec4 vTint;
out vec4 frag;
void main() {
  float a = clamp((0.5 - abs(vSide)) * uView.z + 0.5, 0.0, 1.0) * vTint.a;
  frag = vec4(vTint.rgb * a, a);
}`;

/** Bunga Venus di dalam kotak `host`, digambar di kanvas langit. `wake` membangunkan geraknya waktu ditarik. */
export function openRose(gl: WebGL2RenderingContext, host: HTMLElement, wake: () => void) {
  const programs = { lines: buildProgram(gl, "bunga", VERTEX, LINE), orb: buildProgram(gl, "bola kaca", COVER, FRAGMENT.orb) };
  let behind: { id: WebGLTexture; wide: number; tall: number } | null = null;
  let grown = 0;
  let day = 0;
  const tip = springAt(REST.tip - 0.7, REST.tip);
  const turn = springAt(REST.turn - 1.1, REST.turn);
  const deep = springAt(DEEP.held, DEEP.rest);
  let grab: { id: number; x: number; y: number } | null = null;

  /** Miring dulu, baru diputar. */
  const body = () => {
    const [ct, st] = [Math.cos(tip.at + lean.y.at * 0.12), Math.sin(tip.at + lean.y.at * 0.12)];
    const [cy, sy] = [Math.cos(turn.at + lean.x.at * 0.16), Math.sin(turn.at + lean.x.at * 0.16)];
    return [cy, st * sy, -ct * sy, 0, ct, st, sy, -st * cy, ct * cy];
  };

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    grab = { id: event.pointerId, x: event.clientX, y: event.clientY };
    host.setPointerCapture(event.pointerId);
    host.dataset.held = "";
  };
  const onMove = (event: PointerEvent) => {
    if (grab?.id !== event.pointerId) return;
    const reach = host.clientWidth * 0.42;
    turn.to = clamp(turn.to + (event.clientX - grab.x) / reach, -1.35, 1.35);
    tip.to = clamp(tip.to + (event.clientY - grab.y) / reach, -1.35, 1.35);
    grab = { id: grab.id, x: event.clientX, y: event.clientY };
    wake();
  };
  const onUp = (event: PointerEvent) => {
    if (grab?.id !== event.pointerId) return;
    grab = null;
    delete host.dataset.held;
    [tip.to, turn.to] = [REST.tip, REST.turn];
    wake();
  };
  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerup", onUp);
  host.addEventListener("pointercancel", onUp);

  return {
    /** Mengembalikan true selama masih bergerak. */
    step(dt: number, seen: boolean) {
      if (!seen) return false;
      const { pace, time } = ambient;
      const growing = grown < 1;
      if (growing && !isPlaying()) {
        // Baru terlihat setelah geraknya dijeda: bunganya sudah jadi dan sudah di tempatnya.
        grown = 1;
        [tip.at, turn.at, deep.at] = [REST.tip, REST.turn, DEEP.rest];
      } else if (growing) grown = Math.min(1, grown + dt / 5);
      day = growing ? DAYS * (1 - (1 - grown) ** 2.2) : day + dt * PACE * pace;
      if (!grab) turn.to = REST.turn + 0.3 * Math.sin(time * 0.23) * pace;
      const held = Boolean(grab);
      const tipping = moveSpring(tip, dt, held ? 1.6 : 0.45, held ? 1 : 0.6);
      const turning = moveSpring(turn, dt, held ? 1.6 : 0.45, held ? 1 : 0.6);
      deep.to = held ? DEEP.held : DEEP.rest;
      const folding = moveSpring(deep, dt, held ? 1.2 : 0.5, 0.8);
      return growing || tipping || turning || folding || pace > 0;
    },
    /** `tall` adalah tinggi layar dalam piksel kanvas. */
    draw({ width, height, density, tall }: { width: number; height: number; density: number; tall: number }) {
      if (!programs.lines.ready() || !programs.orb.ready()) return;
      host.dataset.live = "";
      const box = host.getBoundingClientRect();
      const size = box.width;
      const [x, y] = [box.left + size / 2, box.top + size / 2];
      const matrix = body();
      const drawn = Math.floor(day / EVERY);
      const fresh = day / EVERY - drawn;

      const { at, id } = programs.lines;
      gl.useProgram(id);
      gl.bindVertexArray(null);
      gl.uniformMatrix3fv(at("uBody"), false, matrix);
      gl.uniform4f(at("uView"), width, height, density, drawn);
      gl.uniform3f(at("uStage"), x, y, size);
      gl.uniform4f(at("uPhase"), ((drawn * EVERY) / EARTH.year) % 1, ((drawn * EVERY) / VENUS.year) % 1, fresh, deep.at);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, LINES);

      // Kaca kedua planetnya membiaskan bunga dan langit yang baru saja digambar.
      const [left, top] = [Math.max(0, box.left), Math.max(0, box.top)];
      const [wide, high] = [Math.min(width, box.right) - left, Math.min(height, box.bottom) - top];
      const pixels = [Math.round(wide * density), Math.round(high * density)];
      if (pixels[0] < 8 || pixels[1] < 8) return;
      gl.activeTexture(gl.TEXTURE0);
      behind ??= { id: makeTexture(gl, { mips: true }), wide: 0, tall: 0 };
      gl.bindTexture(gl.TEXTURE_2D, behind.id);
      if (behind.wide !== pixels[0] || behind.tall !== pixels[1]) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, pixels[0], pixels[1], 0, gl.RGB, gl.UNSIGNED_BYTE, null);
        [behind.wide, behind.tall] = pixels;
      }
      gl.copyTexSubImage2D(
        gl.TEXTURE_2D, 0, 0, 0, Math.round(left * density), tall - Math.round(top * density) - pixels[1], ...(pixels as [number, number]),
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      const orb = programs.orb;
      gl.useProgram(orb.id);
      gl.uniform1i(orb.at("uScene"), 0);
      const show = ease(0, 0.08, grown);
      for (const [planet, look, share] of [[EARTH, EARTH_GLASS, 0.15], [VENUS, VENUS_GLASS, 0.13]] as const) {
        const angle = ((day / planet.year) % 1) * Math.PI * 2;
        const local = [-Math.sin(angle) * planet.reach, Math.cos(angle) * planet.reach, deep.at / 2];
        const [px, py, pz] = [0, 1, 2].map((r) => local[0] * matrix[r] + local[1] * matrix[3 + r] + local[2] * matrix[6 + r]);
        const near = EYE / (EYE - pz);
        const globe = size * share * near * show;
        if (globe < 2) continue;
        const from = [x + px * near * size - globe / 2, y - py * near * size - globe / 2];
        const corner: [number, number] = [from[0] * density, tall - (from[1] + globe) * density];
        pourGlass(gl, orb.at, look, { x: 0, y: 0, size: globe }, density, corner, [
          1 / wide, 0, 0,
          0, -1 / high, 0,
          (from[0] - left) / wide, 1 - (from[1] - top) / high, 1,
        ]);
        const side = Math.ceil(globe * density);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(Math.floor(corner[0]), Math.floor(corner[1]), side, side);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
      }
    },
    /** Bunga diamnya tampil lagi. */
    close() {
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      delete host.dataset.held;
      delete host.dataset.live;
    },
  };
}
