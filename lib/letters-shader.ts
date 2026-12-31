import { RAMP } from "./gl";

/** Paling banyak huruf dalam satu nama. */
export const LETTERS = 16;

/* Tiap huruf satu balok berputar. Sinar dari mata masuk di permukaan balok itu, lalu berjalan sampai
   menyentuh hurufnya. */
export const LETTER_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uView;                // lebar dan tinggi layar, jarak mata, besar huruf (px CSS)
uniform vec2 uEye;                 // letak mata di layar
uniform vec2 uBulk;                // setengah tebal dan bulatan tepinya, em
uniform vec4 uPlace[${LETTERS}];   // sumbu putarnya di layar, kedalaman, dan seberapa timbul (0 sampai 1)
uniform vec3 uTurn[${LETTERS}];
uniform vec4 uBox[${LETTERS}];     // kotak hurufnya dari sumbu putar, em, y ke atas
uniform vec4 uCut[${LETTERS}];     // kotak yang sama di tekstur bentuknya
out vec3 vAt;
flat out mat3 vBody;
flat out vec3 vEye, vAxis;
flat out vec4 vBox, vCut;
flat out vec3 vBulk;               // setengah tebal, bulatan, timbul

mat3 turned(vec3 a) {
  vec3 s = sin(a), c = cos(a);
  mat3 x = mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x);
  mat3 y = mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y);
  mat3 z = mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
  return x * y * z;
}

void main() {
  vec4 place = uPlace[gl_InstanceID];
  vBox = uBox[gl_InstanceID];
  vCut = uCut[gl_InstanceID];
  vBody = turned(uTurn[gl_InstanceID]);
  vBulk.x = uBulk.x * mix(0.03, 1.0, place.w);
  vBulk.y = min(uBulk.y, vBulk.x * 0.95);
  vBulk.z = place.w;

  int bit = 1 << gl_VertexID;
  vec3 corner = vec3((0x287a & bit) != 0, (0x02af & bit) != 0, (0x31e3 & bit) != 0);
  vAt = vec3(mix(vBox.xy, vBox.zw, corner.xy), (corner.z * 2.0 - 1.0) * vBulk.x);
  vAxis = vec3(place.x, -place.y, place.z);
  vec3 world = vAxis + vBody * vAt * uView.w;
  vec3 eye = vec3(uEye.x, -uEye.y, uView.z);
  vEye = transpose(vBody) * (eye - vAxis) / uView.w;
  float w = (eye.z - world.z) / eye.z;
  vec2 screen = eye.xy + (world.xy - eye.xy) / w;
  gl_Position = vec4(vec2(screen.x / uView.x * 2.0 - 1.0, 1.0 + screen.y / uView.y * 2.0) * w, 0.0, w);
}`;

export const LETTER_FRAGMENT = `#version 300 es
precision highp float;
${RAMP}
uniform sampler2D uShapes;   // jarak ke tepi huruf, em
uniform sampler2D uSilk;
uniform vec4 uFrame;
uniform vec4 uView;
uniform float uPixel;        // lebar satu piksel, em
uniform vec3 uSun;
uniform vec4 uLamp;          // cahaya yang ikut kursor: letak di layar, tinggi, kuat
uniform vec3 uPlain;         // warna tulisannya sebelum timbul
in vec3 vAt;
flat in mat3 vBody;
flat in vec3 vEye, vAxis;
flat in vec4 vBox, vCut;
flat in vec3 vBulk;
out vec4 frag;

float edge(vec2 p) {
  vec2 q = clamp(p, vBox.xy, vBox.zw);
  vec2 at = mix(vCut.xy, vCut.zw, (q - vBox.xy) / (vBox.zw - vBox.xy));
  // Separuh piksel lebih ramping, karena tepi yang dihaluskan menambah separuh piksel keluar.
  return textureLod(uShapes, at, 0.0).r + length(p - q) + uPixel * 0.45;
}

float solid(vec3 p) {
  vec2 e = vec2(edge(p.xy) + vBulk.y, abs(p.z) - vBulk.x + vBulk.y);
  return min(max(e.x, e.y), 0.0) + length(max(e, 0.0)) - vBulk.y;
}

vec3 slope(vec3 p) {
  vec2 e = vec2(0.010, 0.0);
  vec2 way = vec2(edge(p.xy + e) - edge(p.xy - e), edge(p.xy + e.yx) - edge(p.xy - e.yx)) / (2.0 * e.x);
  vec2 q = max(vec2(edge(p.xy) + vBulk.y, abs(p.z) - vBulk.x + vBulk.y), 0.0);
  return normalize(vec3(way * q.x, sign(p.z) * q.y) + vec3(0.0, 0.0, 1e-4));
}

void main() {
  vec3 way = normalize(vAt - vEye), p = vAt, best = vAt;
  float close = 1.0;
  for (int i = 0; i < 40; i++) {
    float d = solid(p);
    if (d < close) {
      close = d;
      best = p;
    }
    if (d < uPixel * 0.03 || p.z * sign(way.z) > vBulk.x + 0.02) break;
    p += way * d;
  }
  float cover = clamp(1.0 - close / uPixel, 0.0, 1.0);
  if (cover <= 0.0) discard;

  vec3 n = vBody * slope(best);
  vec3 back = vBody * -way;
  vec3 world = vAxis + vBody * best * uView.w;
  float grazing = pow(1.0 - clamp(dot(n, back), 0.0, 1.0), 3.0);

  // Mutiara: terang di sisi cahaya, mawar lalu lembayung di sisi yang berpaling.
  vec3 color = ramp(0.5 + 0.5 * dot(n, uSun), 1.0);
  color += 0.05 * cos(6.2832 * (n.x * 0.7 + n.y * 0.5 + vec3(0.0, 0.33, 0.67)));
  vec3 bounce = reflect(-back, n);
  vec2 there = (vec2(world.x, -world.y) + vec2(bounce.x, -bounce.y) * 0.3 * uView.x) / uView.x;
  float silk = texture(uSilk, (there - uFrame.xy) * uFrame.zw).r;
  color = mix(color, ramp(silk * 0.9, 0.0), 0.05 + 0.45 * grazing);
  color += pow(max(dot(n, normalize(uSun + back)), 0.0), 70.0) * 0.5;
  // Makin ke belakang makin gelap, jadi mukanya yang paling mudah dibaca.
  float sunk = 0.5 + 0.5 * best.z * sign(way.z) / vBulk.x;
  color *= mix(vec3(1.0), vec3(0.40, 0.30, 0.56), 0.85 * smoothstep(0.12, 1.0, sunk));

  vec3 lamp = vec3(uLamp.x, -uLamp.y, uLamp.z) - world;
  float glow = uLamp.w * exp(-dot(lamp.xy, lamp.xy) / (uLamp.z * uLamp.z * 3.0));
  vec3 toLamp = normalize(lamp);
  color += glow * (vec3(1.0, 0.80, 0.86) * max(dot(n, toLamp), 0.0) * 0.16
    + pow(max(dot(n, normalize(toLamp + back)), 0.0), 40.0) * 0.7);

  color = mix(uPlain, color, smoothstep(0.0, 0.6, vBulk.z));
  frag = vec4(min(color, 1.0) * cover, cover);
}`;
