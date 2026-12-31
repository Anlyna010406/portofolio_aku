import { RAMP } from "./gl";

/* Langit hidup. Kameranya memakai proyeksi stereografik yang sama dengan gambar diamnya, jadi saat halaman
   baru dibuka keduanya bertumpuk pas dan peralihannya tidak terlihat. */

const LENS = `
uniform vec4 uSize;      // lebar, tinggi (px CSS), piksel kanvas per px CSS, scroll halaman
uniform vec3 uLens;      // pusat lensa di layar, dua kali jarak fokusnya
uniform vec4 uDawnBox;   // tempat fajar di layar`;

export const STOPS = 7;
/** Banyaknya tulisan yang bisa dihindari bintang sekaligus dalam satu layar. */
export const WORDS = 10;

/** Warna malam, sutra Bima Sakti, dan fajar di ujung halaman. */
export const SKY = `#version 300 es
precision highp float;
${LENS}
${RAMP}
uniform sampler2D uSilk, uFlow, uNoise, uBrush, uDawn, uDawnFlow;
uniform mat3 uBack;            // arah di kamera sekarang ke kamera di puncak halaman
uniform vec4 uFrame;           // tempat gambar sutra: awal dan skala, dalam lebar layar
uniform vec3 uPole, uCore, uSide;  // kutub, pusat, dan sisi galaksi di kamera puncak halaman
uniform vec4 uStops[${STOPS}]; // warna malam dan letaknya di halaman
uniform vec2 uLight;           // arah datang cahaya di layar
uniform vec3 uState;           // waktu, sutra yang sudah terurai, fajar siap
out vec4 frag;

float silk(vec2 at) {
  vec2 uv = (at - uFrame.xy) * uFrame.zw;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.035), min(uv, 1.0 - uv));
  return texture(uSilk, uv, -0.6).r * edge.x * edge.y;
}

vec3 night(float y) {
  vec3 color = uStops[0].rgb;
  for (int i = 1; i < ${STOPS}; i++) {
    float from = uStops[i - 1].w;
    color = mix(color, uStops[i].rgb, clamp((y - from) / max(uStops[i].w - from, 1.0), 0.0, 1.0));
  }
  return color;
}

/* Seratnya digeser sepanjang arahnya sendiri. Dua lapis bergantian: yang satu memudar saat ia harus kembali
   ke awal, jadi alirannya tidak pernah terlihat melompat. */
vec3 milky(vec2 screen, vec3 color) {
  vec2 q = vec2(screen.x - uLens.x, uLens.y - screen.y) / uLens.z;
  float m = dot(q, q);
  vec3 ray = uBack * (vec3(2.0 * q, 1.0 - m) / (1.0 + m));
  if (ray.z < -0.3) return color;
  vec2 at = (uLens.xy + vec2(ray.x, -ray.y) * uLens.z / (1.0 + ray.z)) / uSize.x;
  vec4 brush = texture(uBrush, screen / uSize.xy);
  vec2 flow = texture(uFlow, (at - uFrame.xy) * uFrame.zw).rg * 2.0 - 1.0;
  float time = uState.x;
  float along = atan(dot(ray, uSide), dot(ray, uCore));
  float across = asin(clamp(dot(ray, uPole), -1.0, 1.0));

  // Kain yang mengombak: gelombang panjang berjalan sepanjang pita, dan lerengnya menangkap cahaya.
  float a = along * 6.0 - time * 0.34 + across * 3.0;
  float b = along * 13.0 + time * 0.46 - across * 8.0 + 1.7;
  float wave = 0.62 * sin(a) + 0.38 * sin(b);
  float slope = 0.55 * cos(a) + 0.45 * cos(b);
  at += vec2(-flow.y, flow.x) * wave * 0.0075 - brush.xy;

  float start = texture(uNoise, at * 1.7).g;
  float phase = fract(time * 0.05 + start);
  float other = fract(phase + 0.5);
  float turn = abs(phase * 2.0 - 1.0);
  vec2 slide = flow * 0.045;
  vec2 here = at - slide * (phase - 0.5);
  float one = silk(here);
  float d = mix(one, silk(at - slide * (other - 0.5)), turn);

  float lit = (one - silk(here + uLight * 0.0035)) * (1.0 - turn * 0.6);
  float glint = exp(-pow((fract(along * 0.27 - time * 0.028) - 0.5) * 9.0, 2.0));
  d *= 1.0 + 0.16 * slope + 0.20 * glint;
  d -= brush.z * (0.10 + 0.34 * d);
  float lift = mix(0.02, 0.92, uState.y);
  float cover = smoothstep(lift, lift + 0.32, d) * (1.0 - uState.y * uState.y);
  return mix(color, ramp((d + lit * 1.5) * (1.0 - 0.42 * uState.y), 0.0), cover);
}

vec3 dawn(vec2 screen, vec3 color) {
  vec2 uv = (screen - uDawnBox.xy) / uDawnBox.zw;
  if (uv.y < 0.0 || uState.z <= 0.0) return color;
  float time = uState.x;
  vec2 flow = texture(uDawnFlow, uv).rg * 2.0 - 1.0;
  float open = smoothstep(0.0, 0.35, uv.y) * (1.0 - smoothstep(0.85, 1.0, uv.y));
  uv.y += open * (0.010 * sin(uv.x * 9.0 - time * 0.30) + 0.006 * sin(uv.x * 21.0 + time * 0.42));
  vec2 slide = flow * vec2(0.05, 0.05 * uDawnBox.z / uDawnBox.w) * open;
  float phase = fract(time * 0.045 + texture(uNoise, uv * vec2(1.6, 0.8)).g);
  float other = fract(phase + 0.5);
  vec4 one = texture(uDawn, uv - slide * (phase - 0.5));
  vec4 two = texture(uDawn, uv - slide * (other - 0.5));
  vec4 seen = mix(one, two, abs(phase * 2.0 - 1.0));
  return mix(color, seen.rgb, seen.a * uState.z);
}

void main() {
  vec2 screen = vec2(gl_FragCoord.x, uSize.y * uSize.z - gl_FragCoord.y) / uSize.z;
  vec3 color = night(screen.y + uSize.w);
  if (uState.y < 1.0) color = milky(screen, color);
  color = dawn(screen, color);
  // Butiran setipis satu tingkat warna, supaya gradasinya tidak bergaris.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  frag = vec4(color + (grain - 0.5) / 255.0, 1.0);
}`;

/* Arah bintang ke layar. Bintang yang dekat bergeser lebih jauh daripada yang jauh, sesuai jarak aslinya. */
const PROJECT = `
uniform mat3 uAim;       // arah di langit ke kamera
uniform vec3 uShift;     // langkah pengamat ke kanan, atas, dan depan

vec3 project(vec3 sky, float near) {
  vec3 p = normalize(uAim * sky - uShift * near);
  float k = uLens.z / max(1.0 + p.z, 0.02);
  return vec3(uLens.x + p.x * k, uLens.y - p.y * k, p.z);
}

vec4 clip(vec2 screen) {
  vec2 p = screen / uSize.xy * 2.0 - 1.0;
  return vec4(p.x, -p.y, 0.0, 1.0);
}`;

export const STAR_VERTEX = `#version 300 es
precision highp float;
${LENS}
${PROJECT}
in float aU, aV, aBright, aColor, aFar;
uniform vec3 uDrift;     // gerak langit sejak gambar sebelumnya (px), waktu
uniform vec4 uWords[${WORDS}]; // kotak tulisan di layar: kiri, atas, kanan, bawah
out vec2 vAt;
out vec4 vTint;
flat out vec3 vShape;    // jari-jari, panjang jejak, kuat pendar

vec3 unfold(vec2 e) {
  vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * vec2(v.x < 0.0 ? -1.0 : 1.0, v.y < 0.0 ? -1.0 : 1.0);
  return normalize(v);
}

void main() {
  float mag = aBright * 255.0 / 32.0 - 1.5;
  float light = exp2(aFar * 255.0 / 25.0 + 2.0);
  float near = aFar > 0.999 ? 0.15 : min(2.2, pow(64.0 / light, 0.6));
  vec3 p = project(unfold(vec2(aU, aV) * 2.0 - 1.0), near);
  float zoom = uSize.x / 1200.0;
  float radius = max(0.45, 3.1 * pow(10.0, -0.13 * mag)) * zoom;
  float tail = min(length(uDrift.xy) * (0.7 + 0.5 * near), 90.0);
  float halo = 1.0 - smoothstep(-0.5, 1.6, mag);

  float seed = fract(float(gl_InstanceID) * 0.6180339);
  float twinkle = 1.0 - 0.34 * pow(0.5 + 0.5 * sin(uDrift.z * (1.1 + 2.2 * seed) + seed * 40.0), 3.0);
  float alpha = min(1.0, 0.45 + 0.13 * (6.2 - mag)) * twinkle / (1.0 + tail * 0.05);
  alpha *= 1.0 - smoothstep(0.0, 0.30, (p.y - uDawnBox.y) / uDawnBox.w);
  // Seperti di peta bintang cetak: bintang menyingkir dari tulisan supaya tidak terbaca sebagai titik.
  for (int i = 0; i < ${WORDS}; i++) {
    vec2 gap = max(max(uWords[i].xy - p.xy, p.xy - uWords[i].zw), 0.0);
    alpha *= mix(0.10, 1.0, smoothstep(2.0, 22.0, length(gap)));
  }

  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float room = radius * (1.0 + 3.0 * halo) + 1.5;
  vec2 way = tail > 0.5 ? normalize(uDrift.xy) : vec2(0.0, 1.0);
  vec2 offset = corner * vec2(room, room + tail * 0.5);
  vAt = offset;
  vShape = vec3(radius, tail * 0.5, halo);
  float tone = aColor * 2.55 - 0.4;
  vec3 tint = tone < 0.2 ? vec3(0.875, 0.910, 1.0) : tone < 0.9 ? vec3(1.0, 0.965, 0.925) : vec3(1.0, 0.851, 0.812);
  vTint = vec4(tint, alpha);
  gl_Position = p.z < -0.72 || alpha < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0)
    : clip(p.xy + vec2(way.y, -way.x) * offset.x + way * offset.y);
}`;

export const STAR_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uSize;
in vec2 vAt;
in vec4 vTint;
flat in vec3 vShape;
out vec4 frag;
void main() {
  float reach = length(vec2(vAt.x, max(abs(vAt.y) - vShape.y, 0.0)));
  float body = clamp((vShape.x - reach) * uSize.z + 0.5, 0.0, 1.0);
  float glow = exp(-reach * reach / (vShape.x * vShape.x * 3.4)) * 0.30 * vShape.z;
  float a = vTint.a * max(body, glow);
  frag = vec4(vTint.rgb * a, a);
}`;

/** Garis rasi. Tumbuh dari satu bintang ke bintang berikutnya. */
export const LINE_VERTEX = `#version 300 es
precision highp float;
${LENS}
${PROJECT}
in vec4 aFrom, aTo;      // arah dan kedekatan kedua bintangnya
uniform float uGrow;
out float vSide;
void main() {
  vec3 a = project(aFrom.xyz, aFrom.w), b = project(aTo.xyz, aTo.w);
  vec2 way = b.xy - a.xy;
  float span = max(length(way), 0.001);
  way /= span;
  float gap = min(7.0, span * 0.25);
  float along = mix(gap, span - gap, float(gl_VertexID >> 1) * uGrow);
  vSide = float(gl_VertexID & 1) * 2.0 - 1.0;
  vec2 at = a.xy + way * along + vec2(way.y, -way.x) * vSide * 1.5;
  gl_Position = min(a.z, b.z) < -0.6 ? vec4(2.0, 2.0, 2.0, 1.0) : clip(at);
}`;

export const LINE_FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uSize;
uniform float uShow;
in float vSide;
out vec4 frag;
void main() {
  float a = clamp((0.6 - abs(vSide) * 1.5) * uSize.z + 0.5, 0.0, 1.0) * uShow;
  frag = vec4(vec3(0.992, 0.945, 0.925) * a, a);
}`;
