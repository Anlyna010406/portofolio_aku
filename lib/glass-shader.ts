/* Kaca sungguhan: tiap piksel menembakkan satu sinar ke bendanya, dibelokkan saat masuk, dibelokkan
   lagi saat keluar, lalu jatuh di gambar latarnya. Merah, hijau, dan biru dibelokkan sedikit berbeda,
   jadi tepinya memisah seperti prisma. */

/** Benda kaca dalam satuannya sendiri: jari-jari sekitar 1, `RADIUS` piksel CSS per satuan. */
const COMMON = `
precision highp float;
uniform sampler2D uScene;
uniform mat3 uToScene;   // piksel kanvas ke koordinat gambar latar
uniform vec2 uSize;      // lebar kanvas dan jari-jari benda, piksel CSS
uniform float uDpr;
uniform vec2 uCorner;    // sudut kiri bawah bendanya di kanvas, piksel
uniform vec3 uTurn;
uniform vec3 uTint;
uniform vec4 uMatter;    // jarak ke latar, susu, mutiara, terang sekitar
out vec4 frag;

const float IOR = 1.42;

mat3 turned(vec3 a) {
  vec3 s = sin(a), c = cos(a);
  mat3 x = mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x);
  mat3 y = mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y);
  mat3 z = mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
  return x * y * z;
}

/* Langit di sekeliling benda, untuk pantulan: mawar di atas, lembayung di bawah, satu cahaya di kiri atas. */
vec3 around(vec3 d) {
  float up = d.y * 0.5 + 0.5;
  vec3 night = mix(vec3(0.36, 0.36, 0.66), vec3(1.0, 0.78, 0.84), smoothstep(0.05, 0.9, up));
  vec3 day = mix(vec3(0.74, 0.40, 0.55), vec3(1.0, 0.93, 0.90), smoothstep(0.05, 0.85, up));
  float key = smoothstep(0.70, 0.93, dot(d, normalize(vec3(-0.50, 0.70, 0.50))));
  float fill = smoothstep(0.82, 0.97, dot(d, normalize(vec3(0.78, -0.35, 0.42))));
  return mix(night, day, uMatter.w) + vec3(1.0, 0.95, 0.92) * key * 2.1 + vec3(1.0, 0.72, 0.80) * fill * 0.8;
}

vec3 behind(vec2 pixel) {
  return texture(uScene, (uToScene * vec3(pixel, 1.0)).xy).rgb;
}

/* a, n: titik dan arah permukaan depan. b, m: permukaan belakang. path: tebal kaca di antaranya. */
vec4 glass(vec3 a, vec3 n, vec3 inside, vec3 b, vec3 m, float path, float cover) {
  vec3 eye = vec3(0.0, 0.0, -1.0);
  vec3 color;
  for (int i = 0; i < 3; i++) {
    vec3 out_ = refract(inside, m, IOR + (float(i) - 1.0) * 0.03);
    vec3 seen;
    if (dot(out_, out_) < 0.01 || out_.z > -0.10) {
      seen = around(reflect(inside, m)) * 0.7;
    } else {
      vec2 at = b.xy + out_.xy / -out_.z * (b.z + uMatter.x);
      seen = behind(vec2(uSize.x * 0.5 + at.x * uSize.y, uSize.x * 0.5 - at.y * uSize.y));
    }
    color[i] = seen[i];
  }
  float facing = max(dot(-eye, n), 0.0);
  color *= exp(-path * (1.0 - uTint) * 0.9);
  float lit = smoothstep(-0.9, 1.1, dot(normalize(vec3(-0.45, 0.80, 0.40)), a));
  color = mix(color, mix(vec3(0.80, 0.44, 0.66), vec3(1.0, 0.86, 0.88), lit), (1.0 - exp(-path * 2.4)) * uMatter.y);

  vec3 film = 0.5 + 0.5 * cos(6.2832 * (1.15 * facing + 0.22 * n.x + 0.30 * n.y + vec3(0.02, 0.30, 0.60)));
  vec3 bounce = reflect(eye, n);
  float rim = 0.04 + 0.96 * pow(1.0 - facing, 3.6);
  color = mix(color, around(bounce) * mix(vec3(1.0), film * 1.3, 0.45), clamp(rim, 0.0, 1.0) * 0.9);
  color += film * vec3(1.0, 0.86, 0.95) * uMatter.z * (0.25 + 0.75 * (1.0 - facing));

  float spark = pow(max(dot(bounce, normalize(vec3(-0.42, 0.66, 0.62))), 0.0), 60.0);
  float glow = pow(max(dot(bounce, normalize(vec3(0.62, -0.55, 0.56))), 0.0), 22.0);
  color += vec3(1.0, 0.98, 0.96) * spark * 1.3 + vec3(1.0, 0.80, 0.87) * glow * 0.34;
  return vec4(min(color, vec3(1.0)) * cover, cover);
}

vec2 place() {
  return ((gl_FragCoord.xy - uCorner) / uDpr - uSize.x * 0.5) / uSize.y;
}`;

/** Bola bisa dihitung langsung tanpa menelusuri sinar. */
const ORB = `
void main() {
  const float r = 0.96;
  vec2 p = place();
  float reach = length(p);
  float cover = clamp((r - reach) * uSize.y * uDpr + 0.5, 0.0, 1.0);
  if (cover <= 0.0) { frag = vec4(0.0); return; }
  vec3 a = vec3(p, sqrt(max(r * r - reach * reach, 1e-4)));
  vec3 n = normalize(a);
  vec3 inside = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / IOR);
  float path = -2.0 * dot(a, inside);
  vec3 b = a + inside * path;
  frag = glass(a, n, inside, b, -normalize(b), path, cover);
}`;

const MARCH = `
mat3 body;
float solid(vec3 p);
float field(vec3 p) { return solid(body * p); }

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.0025, -0.0025);
  return normalize(e.xyy * field(p + e.xyy) + e.yyx * field(p + e.yyx) + e.yxy * field(p + e.yxy) + e.xxx * field(p + e.xxx));
}

/* Menelusuri sinar sampai kena bendanya. Mengembalikan jarak, dan seberapa penuh pikselnya tertutup. */
vec2 meet(vec3 from) {
  float t = 0.0, near = 1e3, nearest = 0.0;
  for (int i = 0; i < 64; i++) {
    float d = field(from - vec3(0.0, 0.0, t));
    if (d < near) { near = d; nearest = t; }
    if (d < 0.0012) return vec2(t, 1.0);
    t += max(d * 0.9, 0.004);
    if (t > 3.2) break;
  }
  return vec2(nearest, 1.0 - smoothstep(0.0, 1.2 / (uSize.y * uDpr), near));
}

vec4 through(vec3 a, float cover) {
  vec3 n = normalAt(a);
  vec3 inside = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / IOR);
  float path = 0.03;
  for (int i = 0; i < 40; i++) {
    float d = -field(a + inside * path);
    if (d < 0.001) break;
    path += max(d * 0.95, 0.004);
  }
  vec3 b = a + inside * path;
  return glass(a, n, inside, b, -normalAt(b), path, cover);
}`;

/** Cincin yang mengelilingi foto. Separuh belakangnya tertutup foto, separuh depannya menjatuhkan bayangan. */
const RING = `
uniform float uGlobe;    // jari-jari foto

float solid(vec3 p) {
  return length(vec2(length(p.xz) - 0.86, p.y)) - 0.08;
}

float shadow(vec3 from) {
  vec3 light = normalize(vec3(-0.35, 0.80, 0.62));
  float clear = 1.0, t = 0.02;
  for (int i = 0; i < 18; i++) {
    float d = field(from + light * t);
    clear = min(clear, 5.0 * d / t);
    if (clear < 0.02 || t > 0.9) break;
    t += max(d * 0.8, 0.02);
  }
  return 1.0 - clamp(clear, 0.0, 1.0);
}

void main() {
  vec2 p = place();
  if (dot(p, p) > 1.02) { frag = vec4(0.0); return; }
  body = turned(uTurn);
  float reach = length(p);
  float globe = reach < uGlobe ? sqrt(uGlobe * uGlobe - reach * reach) : -9.0;
  vec3 from = vec3(p, 1.6);
  vec2 hit = meet(from);
  vec3 a = from - vec3(0.0, 0.0, hit.x);
  if (hit.y > 0.0 && a.z > globe) { frag = through(a, hit.y); return; }
  float shade = globe > 0.0 ? shadow(vec3(p, globe)) * 0.42 * smoothstep(0.0, 0.03, uGlobe - reach) : 0.0;
  frag = vec4(vec3(0.20, 0.08, 0.22) * shade, shade);
}`;

const source = (...parts: string[]) => ["#version 300 es", ...parts].join("\n");

export const FRAGMENT = {
  orb: source(COMMON, ORB),
  ring: source(COMMON, MARCH, RING),
};
