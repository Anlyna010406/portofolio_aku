import { RAMP } from "./gl";

/** Kawah baru yang bisa ada sekaligus. */
export const HOLES = 6;
/** Baris warna di tekstur ramp: tanah siang dan garis malamnya. */
export const [GROUND_ROW, DUSK_ROW] = [2, 3];

export const MOON_VERTEX = `#version 300 es
uniform vec2 uBand;      // tepi atas dan bawah yang digambar, -1 sampai 1
void main() {
  gl_Position = vec4(float(gl_VertexID & 1) * 2.0 - 1.0, mix(uBand.x, uBand.y, float(gl_VertexID >> 1)), 0.0, 1.0);
}`;

/* Permukaan Bulan dari peta kemiringan NASA LOLA. Tepi atasnya cakrawala bola, tepi bawahnya garis malam.
   Semua panjang dalam lebar layar, dihitung dari sudut kiri atas bagian Tentang. */
export const MOON = `#version 300 es
precision highp float;
${RAMP}
uniform sampler2D uRelief, uNoise;
uniform vec4 uSize;      // lebar dan tinggi layar (px CSS), piksel per px CSS, tepi atas bagian ini di layar
uniform vec4 uLand;      // tinggi bagian, tinggi senjanya, lebar gambar senjanya, waktu
uniform mat3 uTop, uLow; // kerangka layar ke kerangka peta, untuk cakrawala dan senja
uniform vec3 uSun;
uniform vec4 uLamp;      // kursor sebagai matahari kecil: letak, tinggi, kuat
uniform vec4 uDusk;      // arah datang cahayanya, pergeseran garis malam, dan kuat lampu di sisi malam
uniform vec4 uHoles[${HOLES}]; // letak, jari-jari, umur (detik; negatif selama masih jatuh)
uniform vec3 uPearl, uNight;
out vec4 frag;

const float LIMB = 1.10;     // jari-jari cakrawalanya
const float HORIZON = 0.40;  // sampai sejauh ini reliefnya terlihat
const float HALF = 0.520567; // setengah lebar petanya: tan(55 derajat / 2)

/* Titik di permukaan, dua arah singgungnya, dan kemiringan tanah ke kedua arah itu. */
struct Land { vec3 p, right, up; vec2 slope; float rock; };

vec2 steep(vec2 code) {
  vec2 t = code * 2.0 - 1.0;
  return sign(t) * pow(abs(t), vec2(1.42857)) * 0.5;
}

Land land(vec3 p, float gain) {
  vec2 q = p.xy / (1.0 + p.z);
  float m = dot(q, q);
  Land l;
  l.p = p;
  l.right = vec3(1.0 + m - 2.0 * q.x * q.x, -2.0 * q.x * q.y, -2.0 * q.x) / (1.0 + m);
  l.up = vec3(-2.0 * q.x * q.y, 1.0 + m - 2.0 * q.y * q.y, -2.0 * q.y) / (1.0 + m);
  vec2 uv = clamp(vec2(q.x, -q.y) / HALF * 0.5 + 0.5, 0.004, 0.996);
  vec2 row = vec2(uv.x, uv.y / 2.25), next = vec2(0.0, 1.0 / 2.25);
  l.slope = steep(vec2(texture(uRelief, row).r, texture(uRelief, row + next).r)) * gain;
  l.rock = (textureLod(uRelief, row * 0.25 + next * 2.0, 0.0).r - 0.5) / 1.6;
  return l;
}

float facing(Land l, vec3 light) {
  float rise = dot(l.p, light) - l.slope.x * dot(l.right, light) - l.slope.y * dot(l.up, light);
  return rise / sqrt(1.0 + dot(l.slope, l.slope));
}

/* Butiran kapur yang memanjang, seperti serat di gambar lainnya. */
float chalk(vec2 at) {
  float one = texture(uNoise, vec2(at.x * 2.2 + at.y * 0.3, at.y * 26.0)).g;
  float two = texture(uNoise, vec2(at.x * 5.0, at.y * 60.0 + at.x * 2.0)).a;
  return one * 0.5 + two * 0.5 - 0.5;
}

void main() {
  float px = 1.0 / (uSize.x * uSize.z);
  vec2 at = (vec2(gl_FragCoord.x, uSize.y * uSize.z - gl_FragCoord.y) / uSize.z - vec2(0.0, uSize.w)) / uSize.x;
  vec2 ball = vec2(at.x - 0.5, LIMB - at.y) / LIMB;
  float reach = length(ball);
  float cover = at.y < 0.5 ? clamp((1.0 - reach) * LIMB / px + 0.5, 0.0, 1.0) : 1.0;

  vec2 gap = uLamp.xy - at;
  float far = dot(gap, gap);
  vec3 lamp = normalize(vec3(gap.x, -gap.y, uLamp.z));
  vec3 sun = normalize(mix(uSun, lamp, uLamp.w * 0.86));
  float grain = chalk(at);

  // Kawah baru: lekukan dengan bibir, semburan di sekelilingnya, dan debu yang masih beterbangan.
  vec2 dent = vec2(0.0);
  float spray = 0.0, dust = 0.0, marked = 0.0, streak = 0.0, floor_ = 0.0;
  for (int i = 0; i < ${HOLES}; i++) {
    vec4 hole = uHoles[i];
    if (hole.z <= 0.0) continue;
    vec2 d = at - hole.xy;
    if (hole.w < 0.0) {
      // Batunya masih jatuh dari kanan atas.
      vec2 way = vec2(0.42, -0.91);
      float gone = -hole.w / 0.42;
      vec2 head = d - way * gone * gone * 0.62;
      float along = clamp(dot(head, way), 0.0, 0.20);
      float line = length(head - way * along) / (hole.z * 0.13 * (1.0 - along * 4.4) + px * 0.8);
      streak = max(streak, (1.0 - smoothstep(0.4, 1.6, line)) * pow(1.0 - along / 0.20, 1.8) * smoothstep(1.0, 0.8, gone));
      continue;
    }
    float r = length(d) / hole.z;
    if (r > 14.0) continue;
    float age = hole.w, pop = 1.0 - exp(-age * 9.0) * cos(age * 16.0);
    vec2 out_ = d / max(length(d), 1e-5);
    float inner = r * 1.25 * (1.0 - smoothstep(0.78, 1.06, r));
    float outer = 0.95 * exp(-(r - 1.0) * 2.6) * smoothstep(0.92, 1.12, r);
    dent += out_ * vec2(1.0, -1.0) * (inner - outer) * pop;
    floor_ += ((1.0 - smoothstep(0.55, 1.0, r)) - 0.8 * exp(-pow((r - 1.02) / 0.16, 2.0))) * pop;
    float turn = atan(d.y, d.x);
    float rays = pow(texture(uNoise, vec2(turn * 0.9549, hole.x * 7.3 + r * 0.004)).g, 2.0);
    spray += rays * exp(-max(r - 1.0, 0.0) * 0.55) * smoothstep(0.9, 1.3, r) * min(age * 5.0, 1.0);
    marked = max(marked, 1.0 - smoothstep(2.2, 5.0, r));
    float front = 1.0 + 11.0 * (1.0 - exp(-age * 2.3));
    float cloud = exp(-pow((r - front) / (0.9 + 1.6 * age), 2.0)) + 0.55 * exp(-r * r / (front * front)) * exp(-age * 2.0);
    float torn = texture(uNoise, vec2(turn * 0.318 + age * 0.05, r * 0.06 - age * 0.4)).r;
    dust += cloud * (0.35 + 0.9 * torn) * exp(-age * 1.9) * min(age * 14.0, 1.0) * (1.0 - smoothstep(9.0, 14.0, r));
  }
  // Kawah tepat di bawah kursor tetap mendapat cahaya miring, kalau tidak lekukannya tidak terlihat.
  vec3 slant = normalize(mix(uSun, lamp, uLamp.w * 0.45));
  float dented = (slant.z - dot(dent, slant.xy)) / sqrt(1.0 + dot(dent, dent)) - slant.z;

  float sunlit = uLamp.w * exp(-far / 0.035);
  vec3 color = mix(uPearl, vec3(1.0, 0.985, 0.965), 0.75 * sunlit);
  float shown = marked;
  float tone = 0.60;
  float depth = (1.0 - reach) * LIMB / HORIZON;
  if (at.y < HORIZON && cover > 0.0) {
    Land l = land(uTop * vec3(ball, sqrt(max(1.0 - reach * reach, 0.0))), 3.0);
    vec3 light = uTop * sun;
    tone += 1.25 * clamp(facing(l, light) - dot(l.p, light), -1.0, 1.0) + 0.55 * l.rock;
    tone += 0.22 * exp(-depth / 0.05);
    shown = max(shown, (1.0 - smoothstep(0.30, 0.98, depth)) * (1.0 - smoothstep(0.55, 0.99, at.y / HORIZON)));
  }
  if (shown > 0.0) {
    tone += 1.1 * dented - 0.12 * floor_ + 0.16 * spray + 0.10 * grain + 0.10 * sunlit;
    color = mix(color, ramp(clamp(tone, 0.0, 1.0), ${GROUND_ROW}.0), shown);
  }

  float low = (at.y - uLand.x + uLand.y) / uLand.y;
  if (low > 0.0) {
    // Di batas atasnya malam belum pernah sampai, jadi sambungannya dengan tanah siang tidak terlihat.
    float v = low + uDusk.z * smoothstep(0.0, 0.5, low);
    vec3 base = mix(uPearl, vec3(0.949, 0.722, 0.753), smoothstep(0.0, 0.42, v));
    base = mix(base, vec3(0.490, 0.333, 0.533), smoothstep(0.40, 0.62, v));
    base = mix(base, uNight, smoothstep(0.58, 0.82, v));
    vec2 p = vec2(at.x - 0.5, (0.5 - low) * uLand.y) / uLand.z * 1.05;
    Land l = land(uLow * vec3(p, sqrt(max(1.0 - dot(p, p), 0.0))), 2.2);
    float height = v < 0.34 ? mix(0.52, 0.20, v / 0.34) : v < 0.60 ? mix(0.20, 0.02, (v - 0.34) / 0.26) : 0.02 - (v - 0.60) * 0.9;
    height = clamp(height, -0.9, 0.9);
    vec3 way = uLow * vec3(uDusk.xy, 0.0);
    float level = sqrt(1.0 - height * height);
    float lit = height - level * (l.slope.x * dot(l.right, way) + l.slope.y * dot(l.up, way));
    lit = lit / sqrt(1.0 + dot(l.slope, l.slope)) + (texture(uNoise, at * vec2(0.7, 1.1)).r - 0.5) * 0.16;
    lit -= dot(dent, uDusk.xy) * level * 0.8;
    float glow = smoothstep(-0.10, 0.62, lit);
    // Lampu di tangan pengunjung: di sisi malam, kawah di sekitarnya ikut terlihat.
    vec3 hand = normalize(vec3(gap.x, -gap.y, 0.075));
    float torch = max(facing(l, uLow * hand) - dot(dent, hand.xy) * 0.7, 0.0);
    torch *= exp(-far / 0.0125) * uDusk.w * (1.0 - smoothstep(0.80, 0.97, low));
    glow = 1.0 - (1.0 - glow) * (1.0 - 0.60 * torch);
    glow += 0.10 * grain * smoothstep(-0.05, 0.3, max(lit, torch)) + 0.35 * l.rock * smoothstep(0.0, 0.3, lit);
    glow += 0.14 * spray * smoothstep(-0.2, 0.3, max(lit, torch));
    float shape = smoothstep(0.0, 0.30, low) * (1.0 - smoothstep(0.84, 0.99, low));
    vec3 night = mix(base, ramp(clamp(glow, 0.0, 1.0), ${DUSK_ROW}.0), max(shape, marked * step(0.02, low)));
    color = mix(color, night, smoothstep(0.0, 0.05, low));
    // Di ujung bawahnya langit malam muncul lagi.
    cover *= 1.0 - smoothstep(0.88, 1.0, low);
  }

  color = mix(color, vec3(0.93, 0.66, 0.74), min(dust, 0.85));
  float dusk = smoothstep(0.35, 0.75, low + uDusk.z * smoothstep(0.0, 0.5, low));
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  frag = vec4((color + (dither - 0.5) / 255.0) * cover, cover);
  vec3 stone = mix(vec3(0.80, 0.34, 0.54), vec3(1.0, 0.90, 0.90), max(dusk, 1.0 - cover));
  frag = mix(frag, vec4(stone, 1.0), streak);
}`;
