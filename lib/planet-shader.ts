import { CLOTH, RAMP, type Ramp } from "./gl";
import type { Project } from "./projects";

/* Empat benda langit, satu untuk tiap proyek. Satuannya lebar gambar planetnya, y ke atas, dan cahayanya
   selalu dari kiri atas. Yang berputar bendanya, bukan gambarnya. */

const COMMON = `#version 300 es
precision highp float;
${RAMP}
${CLOTH}
uniform vec4 uFrame;     // pusat planet dan lebar gambarnya (px CSS), piksel per px CSS
uniform float uTall;     // tinggi kanvas dalam piksel
uniform mat3 uBody;      // arah pandang ke badan planet
uniform vec3 uTouch;     // letak kursor di gambar planet, dan seberapa terasa
uniform float uTime;
uniform vec3 uNight;
out vec4 frag;

const vec3 LIGHT = vec3(-0.5221, 0.5823, 0.6225);

vec2 place() {
  vec2 at = vec2(gl_FragCoord.x, uTall - gl_FragCoord.y) / uFrame.w;
  return vec2(at.x - uFrame.x, uFrame.y - at.y) / uFrame.z;
}
float texel() { return 1.0 / (uFrame.z * uFrame.w); }

/* Titik di bola yang menghadap mata. w: seberapa penuh pikselnya tertutup. */
vec4 ball(vec2 p, float r) {
  float reach = length(p) / r;
  float edge = clamp((1.0 - reach) * r / texel() + 0.5, 0.0, 1.0);
  return vec4(p / r / max(reach, 1.0), sqrt(max(1.0 - reach * reach, 0.0)), edge);
}

vec3 touched(float r) {
  vec2 p = uTouch.xy / r;
  float reach = length(p);
  if (reach > 0.96) p *= 0.96 / reach;
  return uBody * vec3(p, sqrt(1.0 - dot(p, p)));
}

/* Kebalikan smoothstep: 1 di bawah a, 0 di atas b. */
float fall(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }

float angle(vec3 a, vec3 b) { return acos(clamp(dot(a, b), -1.0, 1.0)); }

/* Tepi yang menangkap cahaya, seperti kain tipis dilihat dari samping. */
float rim(vec3 n) { return pow(1.0 - n.z, 3.0) * smoothstep(-0.1, 0.9, dot(n, LIGHT)); }

const float TAU = 6.2831853;`;

/** Planet air. Tiap gempa melepas riak yang merambat di permukaannya dan membengkokkan arusnya. */
const TSUNAMI = `
uniform vec4 uQuake[4];  // titik gempa di badan planet, dan umurnya (detik)

void main() {
  vec2 p = place();
  vec4 at = ball(p, 0.44);
  vec3 n = at.xyz, b = uBody * n, sun = uBody * LIGHT;

  float ripple = 0.0, warm = 0.0, relief = 0.0;
  for (int i = 0; i < 4; i++) {
    float age = uQuake[i].w;
    if (age < 0.0) continue;
    vec3 q = uQuake[i].xyz;
    float ang = angle(b, q);
    float reached = smoothstep(0.0, 0.20, age * 0.36 - ang + 0.12);
    float strength = reached * exp(-pow(ang / 0.62, 2.0)) * exp(-pow(age * 0.115, 2.0)) * smoothstep(0.0, 0.4, age) * 1.2;
    float phase = ang * 44.0 - age * 5.2;
    ripple += sin(phase) * strength;
    vec3 away = normalize(b * dot(b, q) - q + vec3(1e-4));
    relief += cos(phase) * strength * dot(away, sun);
    warm += exp(-pow(ang / 0.32, 2.0)) * exp(-pow(age * 0.12, 2.0)) * smoothstep(0.0, 0.6, age) * (0.62 + 0.38 * sin(phase));
  }

  float swell = cloud(b * 0.21 + vec3(0.0, uTime * 0.004, 0.0)).r;
  float lat = asin(clamp(b.y, -1.0, 1.0));
  float lon = atan(b.x, b.z) / TAU;
  float field = lat * 3.0 + 0.95 * (swell - 0.5) + 0.23 * ripple;
  vec3 slow = fibre(vec2(lon + uTime * 0.0022, field * 0.115));
  vec3 fast = fibre(vec2(lon - uTime * 0.0035, field * 0.115 + 0.37));
  float silk = slow.r, thread = fast.g, fine = fast.b;

  float band = clamp((sin(field * 5.2 + 2.2 * swell) * 0.5 + 0.5 * silk + 0.25 * swell + 0.22) / 1.2, 0.0, 1.0);
  float d = 0.16 + 0.42 * band + 0.34 * (silk - 0.5) + 0.34 * max(ripple, 0.0) + 0.17 * (thread + fine - 1.0);
  float lit = dot(n, LIGHT) + relief * 0.34;
  d = clamp(d * (0.30 + 0.95 * smoothstep(-0.35, 0.95, lit)), 0.0, 1.0);
  vec3 color = ramp(d, 0.0);
  color = mix(color, ramp(d * 1.15, 1.0), clamp(warm * 1.1, 0.0, 0.92) * smoothstep(-0.2, 0.5, lit));
  color = mix(color, vec3(0.875, 0.918, 0.961), rim(n) * 0.55);
  // Kilau matahari di air.
  float shine = pow(max(dot(reflect(vec3(0.0, 0.0, -1.0), normalize(n + relief * 0.10)), LIGHT), 0.0), 34.0);
  color += vec3(1.0, 0.96, 0.92) * shine * 0.34 * (0.5 + 0.5 * thread);
  frag = vec4(mix(uNight, color, at.w), at.w);
}`;

/** Bulan raster. Titik cetaknya dihitung cahayanya satu per satu, jadi membesar saat berputar ke sisi terang,
    seperti kemajuan yang dipantau. */
const GRAFIKA = `
uniform sampler2D uCrater;
const float ROWS = 46.0;

void main() {
  vec2 p = place();
  vec4 at = ball(p, 0.44);
  vec3 n = at.xyz, b = uBody * n;
  float pi = TAU * 0.5;
  float lat = asin(clamp(b.y, -1.0, 1.0)), lon = atan(b.x, b.z);
  float row = clamp(floor((lat / pi + 0.5) * ROWS), 0.0, ROWS - 1.0);
  float latc = ((row + 0.5) / ROWS - 0.5) * pi;
  float cols = max(3.0, round(2.0 * ROWS * cos(latc)));
  float skew = 0.5 * mod(row, 2.0);
  float col = floor((lon / TAU + 0.5) * cols + skew);
  float lonc = ((col + 0.5 - skew) / cols - 0.5) * TAU;
  vec3 c = vec3(cos(latc) * sin(lonc), sin(latc), cos(latc) * cos(lonc));
  float cell = pi / ROWS * 0.5;
  float reach = angle(b, c) / cell;

  vec3 seen = transpose(uBody) * c;
  vec3 light = normalize(vec3(-0.66, 0.30, 0.52));
  float l = dot(seen, light);
  float crater = texelFetch(uCrater, ivec2(int(mod(col, cols)), int(row)), 0).r * 2.0 - 1.0;
  float tone = smoothstep(-0.28, 0.98, l) + crater * smoothstep(-0.1, 0.5, l);
  // Gelombang kemajuan yang menyapu dari kutub ke kutub, dan titik di dekat kursor yang ikut membesar.
  float sweep = fract(uTime * 0.075) * 3.4 - 1.7;
  tone += 0.20 * exp(-pow((c.y - sweep) / 0.20, 2.0));
  float near = uTouch.z * exp(-pow(angle(c, touched(0.44)) / 0.34, 2.0));
  tone = clamp(tone + 0.62 * near, 0.0, 1.0);

  float radius = 0.10 + 0.98 * sqrt(tone);
  float pixel = texel() / (cell * 0.44) / max(n.z, 0.12);
  float dot_ = clamp((radius - reach) / pixel + 0.5, 0.0, 1.0);
  // Tintanya sedikit cembung: sisi titik yang menghadap cahaya lebih terang.
  vec3 lean = transpose(uBody) * (b - c) / cell;
  float bump = dot(lean, light) * (0.10 + 0.22 * near);
  vec3 ink = ramp(tone + bump, 0.0);
  vec3 base = ramp(smoothstep(-0.2, 1.0, dot(n, light)), 1.0);
  vec3 color = mix(base, ink, dot_);
  frag = vec4(mix(uNight, color, at.w), at.w);
}`;

/** Dua bintang yang saling mengitari. */
const DIGITASK = `
uniform vec4 uBig, uSmall;   // pusat dan jari-jari
uniform mat3 uSpin;          // putaran benda kecil

vec4 surface(vec4 at, mat3 body, float seed, float row) {
  vec3 b = body * at.xyz;
  float swell = cloud(b * 0.19 + seed + vec3(0.0, uTime * 0.005, 0.0)).g;
  float field = asin(clamp(b.y, -1.0, 1.0)) * 2.6 + 1.25 * (swell - 0.5);
  float lon = atan(b.x, b.z) / TAU;
  vec3 silk = fibre(vec2(lon + uTime * 0.003, field * 0.12 + seed));
  vec3 thread = fibre(vec2(lon - uTime * 0.004, field * 0.12 + seed + 0.4));
  float tone = 0.37 + 0.34 * clamp(sin(field * 4.6 + swell * 2.0) * 0.5 + 0.5, 0.0, 1.0)
    + 0.40 * (silk.r - 0.5) + 0.17 * (thread.g + thread.b - 1.0);
  tone = clamp(tone * (0.30 + 0.92 * smoothstep(-0.35, 0.95, dot(at.xyz, LIGHT))), 0.0, 1.0);
  vec3 color = mix(ramp(tone, row), vec3(1.0, 0.945, 0.918), rim(at.xyz) * 0.5);
  return vec4(color, at.w);
}

void main() {
  vec2 p = place();
  vec4 big = ball(p - uBig.xy, uBig.w), small = ball(p - uSmall.xy, uSmall.w);
  vec4 a = surface(big, uBody, 0.10, 0.0);
  vec4 b = surface(small, uSpin, 0.63, 1.0);
  // Yang lewat di depan menjatuhkan bayangan ke yang di belakang.
  bool ahead = uSmall.z > uBig.z;
  float shade = fall(uSmall.w * 0.7, uSmall.w * 1.5, length(p - uSmall.xy - vec2(0.05, -0.06)));
  if (ahead) a.rgb *= 1.0 - 0.42 * shade * smoothstep(0.0, 0.1, uSmall.z - uBig.z);
  vec4 front = ahead ? b : a, back = ahead ? a : b;
  float cover = front.a + back.a * (1.0 - front.a);
  vec3 color = mix(uNight, back.rgb, back.a);
  frag = vec4(mix(color, front.rgb, front.a), cover);
}`;

/** Planet kain dengan cincin selendang. Lipatannya bergerak, dan selendangnya berkibar di bidangnya. */
const FATHANAYA = `
uniform vec3 uRing;      // arah tegak lurus bidang cincin
uniform float uFlutter;

vec4 scarf(vec2 p, float r, out float z) {
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), uRing)), up = cross(uRing, side);
  vec3 q = vec3(p / r, 0.0);
  q.z = -dot(uRing.xy, q.xy) / max(uRing.z, 0.06);
  float ang = atan(dot(q, up), dot(q, side));
  float flow = uTime * 0.55;
  // Selendangnya naik turun dari bidangnya, jadi di layar ia bergeser searah tegak lurus bidang itu.
  float wave = 0.085 * sin(2.0 * ang + 0.6 - flow) + 0.030 * sin(3.0 * ang + 2.1 + flow * 0.7)
    + uFlutter * 0.034 * sin(5.0 * ang - flow * 5.0);
  q.xy -= uRing.xy * wave;
  q.z = -dot(uRing.xy, q.xy) / max(uRing.z, 0.06);
  ang = atan(dot(q, up), dot(q, side));
  float rho = length(q);
  float t = (rho - 1.22) / 0.48;
  float body = smoothstep(0.0, 0.05, t) * fall(0.93, 1.0, t) * (1.0 - 0.75 * exp(-pow((t - 0.62) / 0.035, 2.0)));
  vec3 silk = fibre(vec2(ang / TAU * 1.0 - uTime * 0.006, t * 0.30 + 0.11));
  vec3 thread = fibre(vec2(ang / TAU * 2.0 + uTime * 0.004, t * 0.30 + 0.52));
  float dens = clamp(0.34 + 0.17 * sin(t * 17.0 + 2.2 * sin(ang * 2.0 - flow * 0.4)) + 0.70 * (silk.r - 0.5)
    + 0.40 * (thread.g - 0.5) + 0.25 * (thread.b - 0.5), 0.0, 1.0);
  float slope = 0.17 * cos(2.0 * ang + 0.6 - flow) + 0.090 * cos(3.0 * ang + 2.1 + flow * 0.7)
    + uFlutter * 0.20 * cos(5.0 * ang - flow * 5.0);
  z = q.z;
  return vec4(ramp(dens * 1.25 + 0.1 + slope * 0.8, 1.0), body * clamp(0.35 + 1.1 * dens, 0.0, 0.97));
}

void main() {
  const float r = 0.285;
  vec2 p = place();
  vec4 at = ball(p, r);
  vec3 n = at.xyz, b = uBody * n;
  float swell = cloud(b * 0.24 + vec3(uTime * 0.004, 0.0, 0.0)).b;
  float press = uTouch.z * exp(-pow(angle(b, touched(r)) / 0.42, 2.0));
  float field = asin(clamp(b.y, -1.0, 1.0)) * 2.7 + 1.5 * (swell - 0.5) + press * 0.42;
  float lon = atan(b.x, b.z) / TAU;
  vec3 silk = fibre(vec2(lon + uTime * 0.002, field * 0.12));
  vec3 thread = fibre(vec2(lon, field * 0.12 + 0.3));

  // Lipatan kain: naik pelan, jatuh cepat.
  float phase = fract(field * 1.75 + 0.5 * swell + uTime * 0.02);
  float fold = phase < 0.72 ? smoothstep(0.0, 0.72, phase) : 1.0 - smoothstep(0.72, 1.0, phase);
  float tone = 0.22 + 0.50 * fold + 0.30 * (silk.r - 0.5) + 0.15 * (thread.g + thread.b - 1.0) + press * 0.10;
  tone = clamp(tone * (0.36 + 0.92 * smoothstep(-0.35, 0.95, dot(n, LIGHT))), 0.0, 1.0);
  vec3 color = mix(ramp(tone, 0.0), vec3(1.0, 0.851, 0.863), rim(n) * 0.5);

  float z;
  vec4 ring = scarf(p, r, z);
  // Bayangan cincin di bola, lalu bayangan bola di separuh cincin yang jauh dari cahaya.
  vec3 toward = n - LIGHT * dot(n, uRing) / max(dot(LIGHT, uRing), 0.12);
  float band = length(toward);
  float shaded = dot(n, uRing) * dot(LIGHT, uRing) < 0.0 ? smoothstep(1.18, 1.26, band) * fall(1.62, 1.74, band) : 0.0;
  color = mix(color, vec3(0.231, 0.067, 0.275), shaded * 0.5);
  vec3 spot = vec3(p / r, z);
  float dark = length(spot - LIGHT * dot(spot, LIGHT));
  ring.rgb = mix(ring.rgb, vec3(0.165, 0.137, 0.345), fall(0.88, 1.06, dark) * step(dot(spot, LIGHT), 0.0) * 0.72);

  float front = step(at.w > 0.0 ? n.z : 0.0, z);
  vec3 out_ = mix(uNight, ring.rgb, ring.a);
  float a = ring.a;
  out_ = mix(out_, color, at.w);
  a = a * (1.0 - at.w) + at.w;
  out_ = mix(out_, ring.rgb, ring.a * front * at.w);
  frag = vec4(out_, a);
}`;

/** Tiap ruas pita dibagi sebanyak ini ke samping, supaya seratnya tidak patah di tikungan. */
export const LANES = 8;

/** Benang dari bintang besar ke bintang kecil: pita yang selalu menghadap mata, digambar di antara keduanya. */
export const THREAD_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uFrame;
uniform vec2 uRoom;      // ukuran kanvas, px CSS
in vec4 aHere, aNext;    // kedua ujung ruasnya, dan sejauh mana dari pangkal benang
in vec3 aSide, aTurn;    // arah tepi di kedua ujung itu, dan lebarnya
out vec3 vWay, vAt;
void main() {
  vec4 at = (gl_VertexID & 1) == 0 ? aHere : aNext;
  vec3 side = (gl_VertexID & 1) == 0 ? aSide : aTurn;
  float lane = float(gl_VertexID >> 1) / ${LANES}.0 * 2.0 - 1.0;
  vWay = vec3(at.w, lane, side.z);
  vAt = vec3(at.xy + side.xy * lane, at.z);
  vec2 screen = vec2(uFrame.x + vAt.x * uFrame.z, uFrame.y - vAt.y * uFrame.z);
  gl_Position = vec4(screen.x / uRoom.x * 2.0 - 1.0, 1.0 - screen.y / uRoom.y * 2.0, 0.0, 1.0);
}`;

export const THREAD_FRAGMENT = `${COMMON}
uniform vec4 uBig, uSmall;
in vec3 vWay, vAt;

/* Di balik bintangnya benang tertutup, di mukanya ia timbul dari permukaannya dalam jarak 'soft'. */
float past(vec4 star, float soft) {
  float d = length(vAt.xy - star.xy);
  float cover = clamp((star.w - d) / texel() + 0.5, 0.0, 1.0);
  float skin = star.z + sqrt(max(star.w * star.w - d * d, 0.0));
  return mix(1.0, smoothstep(-0.01, soft, vAt.z - skin), cover);
}

void main() {
  float u = vWay.x, v = vWay.y;
  vec3 silk = fibre(vec2(u * 1.3 - uTime * 0.050, v * vWay.z * 1.35 + 0.23));
  vec3 thread = fibre(vec2(u * 2.0 - uTime * 0.085, v * vWay.z * 1.35 + 0.71));
  float profile = exp(-v * v * 3.2) * fall(0.8, 1.0, abs(v));
  float dens = clamp(profile * (0.30 + 1.15 * silk.r) + 0.5 * (thread.g - 0.5) * profile + 0.3 * (thread.b - 0.5) * profile, 0.0, 1.2);
  float a = smoothstep(0.14, 0.72, dens) * fall(0.93, 1.0, u) * smoothstep(0.0, 0.05, u);
  float tone = clamp(dens * 0.86, 0.0, 1.0);
  vec3 color = mix(ramp(tone, 2.0), ramp(tone, 3.0), smoothstep(0.12, 0.55, u));
  // Pesanan yang sedang jalan: butir terang berekor meluncur di benangnya.
  float parcel = 0.0;
  for (int i = 0; i < 3; i++) {
    float spot = fract(uTime * (0.055 + 0.10 * uTouch.z) + float(i) / 3.0);
    vec2 gap = vec2((u - spot) * 1.9, v * vWay.z);
    float head = exp(-dot(gap, gap) / 0.00026);
    float tail = step(gap.x, 0.0) * exp(gap.x / 0.09 - gap.y * gap.y / 0.00008);
    parcel += (head + tail * 0.8) * smoothstep(0.0, 0.08, spot) * fall(0.9, 1.0, spot);
  }
  parcel = min(parcel, 1.0);
  frag = vec4(mix(color, vec3(1.0, 0.98, 0.95), parcel), max(clamp(a, 0.0, 1.0), parcel) * past(uBig, 0.13) * past(uSmall, 0.02));
}`;

/** Menaruh planet yang sudah jadi di atas langit. Warna malam di baliknya dikeluarkan lagi. */
export const SETTLE = `#version 300 es
precision highp float;
uniform sampler2D uPlanet;
uniform vec3 uNight;
uniform float uShow;
out vec4 frag;
void main() {
  vec4 seen = texelFetch(uPlanet, ivec2(gl_FragCoord.xy), 0);
  frag = vec4(max(seen.rgb - uNight * (1.0 - seen.a), 0.0), seen.a) * uShow;
}`;

type Id = Project["id"];

export const PLANET: Record<Id, string> = {
  tsunami: COMMON + TSUNAMI,
  grafika: COMMON + GRAFIKA,
  digitask: COMMON + DIGITASK,
  fathanaya: COMMON + FATHANAYA,
};

export const RAMPS: Record<Id, Ramp[]> = {
  tsunami: [
    [[0, "#17214c"], [0.22, "#2c4a7e"], [0.45, "#5b87b8"], [0.68, "#a3c3de"], [0.86, "#e4ecf3"], [1, "#fff5ee"]],
    [[0, "#6f2f5c"], [0.4, "#d3678f"], [0.75, "#f6b3c2"], [1, "#fff0e8"]],
  ],
  grafika: [
    [[0, "#4a3a72"], [0.3, "#b4598a"], [0.6, "#ec93ae"], [0.85, "#fbcfd0"], [1, "#fff2e9"]],
    [[0, "#1a2350"], [1, "#3a3570"]],
  ],
  digitask: [
    [[0, "#43245a"], [0.3, "#a84c78"], [0.55, "#e08ba6"], [0.8, "#f8c9ca"], [1, "#fff3ea"]],
    [[0, "#1d2c5e"], [0.3, "#44699c"], [0.55, "#86aed3"], [0.8, "#cfe0ee"], [1, "#fff8f0"]],
    [[0, "#7d5a90"], [0.4, "#d98aa6"], [0.75, "#f6c6ca"], [1, "#fff1e8"]],
    [[0, "#4a639b"], [0.4, "#86aed3"], [0.75, "#cfe0ee"], [1, "#fff8f0"]],
  ],
  fathanaya: [
    [[0, "#3b1146"], [0.22, "#8f1c56"], [0.45, "#cf2a66"], [0.68, "#ee7f9f"], [0.86, "#f9c3cb"], [1, "#fff0e8"]],
    [[0, "#6f5c8f"], [0.35, "#c17c9f"], [0.6, "#eba9bb"], [0.82, "#f8d3d0"], [1, "#fff3ea"]],
  ],
};
