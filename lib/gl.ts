/* Perkakas WebGL 2 yang dipakai bersama oleh langit, planet, Bulan, dan benda kaca. */

export type Program = {
  id: WebGLProgram;
  at(name: string): WebGLUniformLocation | null;
  /** Shader disusun browser di latar supaya halaman tidak tersendat. True begitu siap dipakai. Dipakai sebelum
      siap, halamannya berhenti sampai shadernya jadi. */
  ready(): boolean;
};

/** Satu segitiga besar yang menutup seluruh kanvas. */
export const COVER = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Shader yang masih disusun, di kanvas mana pun. */
const building = new Set<Program>();

/** Selesai begitu semua shader yang sudah diminta siap. Kartu grafisnya mengerjakan kanvas satu per satu: selama
    antreannya belum habis, Firefox menahan halamannya tiap kali melukis satu kanvas saja. */
export async function allBuilt() {
  for (;;) {
    for (const program of building) if (program.ready()) building.delete(program);
    if (!building.size) return;
    await new Promise((next) => requestAnimationFrame(next));
  }
}

export function buildProgram(
  gl: WebGL2RenderingContext,
  label: string,
  vertex: string,
  fragment: string,
  /** Masukan shader vertexnya, berurutan dari lokasi 0. */
  inputs: string[] = [],
): Program {
  const id = gl.createProgram();
  for (const [type, text] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(id, shader);
  }
  inputs.forEach((name, i) => gl.bindAttribLocation(id, i, name));
  gl.linkProgram(id);

  // Firefox tidak bisa ditanya apakah penyusunannya sudah selesai. Sebagai gantinya, pagar ini terbuka begitu
  // semua perintah sebelumnya selesai.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const fence = parallel ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (fence) gl.flush();
  const compiled = () =>
    gl.isContextLost() ||
    (parallel
      ? gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR)
      : !fence || gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED);

  const found = new Map<string, WebGLUniformLocation | null>();
  let checked = false;
  const program: Program = {
    id,
    at(name) {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(id, name));
      return found.get(name) ?? null;
    },
    ready() {
      if (checked) return true;
      if (!compiled()) return false;
      checked = true;
      if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) {
        const notes = gl.getAttachedShaders(id)?.map((shader) => gl.getShaderInfoLog(shader));
        console.error(`Shader "${label}" gagal: ${gl.getProgramInfoLog(id)} ${notes?.join(" ")}`);
      }
      return true;
    },
  };
  building.add(program);
  return program;
}

export function makeTexture(
  gl: WebGL2RenderingContext,
  { repeat = false, mips = false, nearest = false } = {},
) {
  const id = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, id);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  const near = nearest ? gl.NEAREST : gl.LINEAR;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : near);
  return id;
}

/** Gambar yang sudah diurai di luar jalur utama, jadi pengunggahannya tidak menahan animasi. */
export async function fetchBitmap(url: string) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} menjawab ${answer.status}`);
  return createImageBitmap(await answer.blob(), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
}

export const rgb = (hex: string): [number, number, number] => {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
};

export type Ramp = [at: number, hex: string][];

/** Tiap ramp warna jadi satu baris tekstur, dibaca dengan `ramp(t, baris)` dari `RAMP`. */
export function rampTexture(gl: WebGL2RenderingContext, ramps: Ramp[]) {
  const wide = 256;
  const data = new Uint8Array(wide * ramps.length * 4);
  ramps.forEach((stops, row) => {
    for (let i = 0; i < wide; i++) {
      const t = i / (wide - 1);
      const next = Math.max(1, stops.findIndex(([at]) => at >= t));
      const [from, low] = stops[next - 1];
      const [to, high] = stops[next];
      const mix = Math.min(1, Math.max(0, (t - from) / (to - from)));
      const a = rgb(low);
      const b = rgb(high);
      const spot = (row * wide + i) * 4;
      for (let c = 0; c < 3; c++) data[spot + c] = Math.round((a[c] + (b[c] - a[c]) * mix) * 255);
      data[spot + 3] = 255;
    }
  });
  const id = makeTexture(gl);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wide, ramps.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  return id;
}

export const RAMP = `
uniform sampler2D uRamp;
vec3 ramp(float t, float row) {
  float rows = float(textureSize(uRamp, 0).y);
  return texture(uRamp, vec2(clamp(t, 0.0, 1.0) * 0.99609375 + 0.001953125, (row + 0.5) / rows)).rgb;
}`;

/** Acak yang selalu sama untuk benih yang sama. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Derau yang menyambung di tepinya: merah awan lebar, hijau awan kecil, biru butiran halus,
    alfa bintik sedang. Tiap kanal direntangkan memenuhi 0 sampai 1. */
export function noiseTexture(gl: WebGL2RenderingContext, seed = 7) {
  const side = 256;
  const random = seeded(seed);
  const layer = (cells: number, octaves: number) => {
    const out = new Float32Array(side * side);
    for (let o = 0, gain = 1, n = cells; o < octaves; o++, gain /= 2, n *= 2) {
      const grid = Float32Array.from({ length: n * n }, random);
      const at = (i: number) => {
        const x = (i / side) * n;
        const t = x % 1;
        return { low: Math.floor(x) % n, high: (Math.floor(x) + 1) % n, t: t * t * (3 - 2 * t) };
      };
      for (let y = 0; y < side; y++) {
        const v = at(y);
        for (let x = 0; x < side; x++) {
          const u = at(x);
          const top = grid[v.low * n + u.low] * (1 - u.t) + grid[v.low * n + u.high] * u.t;
          const bottom = grid[v.high * n + u.low] * (1 - u.t) + grid[v.high * n + u.high] * u.t;
          out[y * side + x] += (top * (1 - v.t) + bottom * v.t) * gain;
        }
      }
    }
    let low = Infinity;
    let high = -Infinity;
    for (const value of out) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
    return out.map((value) => (value - low) / (high - low));
  };
  const channels = [layer(4, 4), layer(16, 3), layer(side, 1), layer(64, 1)];
  const data = new Uint8Array(side * side * 4);
  channels.forEach((channel, c) => channel.forEach((value, i) => (data[i * 4 + c] = value * 255)));
  const id = makeTexture(gl, { repeat: true, mips: true });
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  return id;
}

/** Hanya dihitung sekali walau dipakai beberapa kanvas. */
const once = <T,>(make: () => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};

/** Serat: tiap baris adalah butiran acak yang ditarik panjang ke samping. Merah helai lebar, hijau benang,
    biru benang halus. Ke samping menyambung tiap 1, jadi bisa dililitkan ke bola tanpa sambungan. */
const FIBRE = { wide: 256, tall: 512 };
const fibres = once(() => {
  const { wide, tall } = FIBRE;
  const random = seeded(31);
  const strand = (blur: number) => {
    let row = Float32Array.from({ length: wide }, random);
    for (let pass = 0; pass < 2; pass++) {
      const next = new Float32Array(wide);
      let sum = 0;
      for (let i = 0; i < blur; i++) sum += row[i];
      for (let i = 0; i < wide; i++) {
        next[(i + (blur >> 1)) % wide] = sum / blur;
        sum += row[(i + blur) % wide] - row[i];
      }
      row = next;
    }
    const mean = row.reduce((sum, value) => sum + value, 0) / wide;
    const wild = Math.sqrt(row.reduce((sum, value) => sum + (value - mean) ** 2, 0) / wide);
    const shade = (random() - 0.5) * 0.55;
    return row.map((value) => ((value - mean) / (wild * 4)) * 0.8 + 0.5 + shade);
  };
  const data = new Uint8ClampedArray(wide * tall * 4).fill(255);
  [
    { rows: 48, blur: 40 },
    { rows: 192, blur: 26 },
    { rows: tall, blur: 16 },
  ].forEach(({ rows, blur }, channel) => {
    const strands = Array.from({ length: rows }, () => strand(blur));
    for (let y = 0; y < tall; y++) {
      const at = (y / tall) * rows;
      const t = at % 1;
      const low = strands[Math.floor(at)];
      const high = strands[(Math.floor(at) + 1) % rows];
      const mix = t * t * (3 - 2 * t);
      for (let x = 0; x < wide; x++)
        data[(y * wide + x) * 4 + channel] = (low[x] + (high[x] - low[x]) * mix) * 255;
    }
  });
  return new Uint8Array(data.buffer);
});

export function fibreTexture(gl: WebGL2RenderingContext) {
  const id = makeTexture(gl, { repeat: true, mips: true });
  gl.texImage2D(
    gl.TEXTURE_2D, 0, gl.RGBA, FIBRE.wide, FIBRE.tall, 0, gl.RGBA, gl.UNSIGNED_BYTE, fibres(),
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  return id;
}

/** Awan tiga dimensi. Dibaca di permukaan bola, jadi tidak punya sambungan maupun kutub. */
const CLOUD = 32;
const clouds = once(() => {
  const random = seeded(12);
  const data = new Uint8ClampedArray(CLOUD ** 3 * 4);
  for (let channel = 0; channel < 4; channel++) {
    const field = new Float32Array(CLOUD ** 3);
    for (const [cells, gain] of [[channel === 2 ? 4 : 8, 1], [16, 0.5], [CLOUD, 0.25]]) {
      const grid = Float32Array.from({ length: cells ** 3 }, random);
      const edges = Array.from({ length: CLOUD }, (_, i) => {
        const at = (i / CLOUD) * cells;
        const t = at % 1;
        return [Math.floor(at), (Math.floor(at) + 1) % cells, t * t * (3 - 2 * t)];
      });
      let i = 0;
      for (const [z0, z1, tz] of edges)
        for (const [y0, y1, ty] of edges)
          for (const [x0, x1, tx] of edges) {
            const line = (y: number, z: number) => {
              const from = (z * cells + y) * cells;
              return grid[from + x0] * (1 - tx) + grid[from + x1] * tx;
            };
            const sheet = (z: number) => line(y0, z) * (1 - ty) + line(y1, z) * ty;
            field[i++] += (sheet(z0) * (1 - tz) + sheet(z1) * tz) * gain;
          }
    }
    const mean = field.reduce((sum, value) => sum + value, 0) / field.length;
    const wild = Math.sqrt(field.reduce((sum, value) => sum + (value - mean) ** 2, 0) / field.length);
    field.forEach((value, i) => (data[i * 4 + channel] = ((value - mean) / (wild * 4) + 0.5) * 255));
  }
  return new Uint8Array(data.buffer);
});

export function cloudTexture(gl: WebGL2RenderingContext) {
  const id = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, id);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R])
    gl.texParameteri(gl.TEXTURE_3D, side, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage3D(
    gl.TEXTURE_3D, 0, gl.RGBA, CLOUD, CLOUD, CLOUD, 0, gl.RGBA, gl.UNSIGNED_BYTE, clouds(),
  );
  return id;
}

export const CLOTH = `
precision highp sampler3D;
uniform sampler2D uFibre;
uniform sampler3D uCloud;

/* at.x berulang tiap 1. Turunannya diluruskan di garis sambung supaya di sana tidak ada bekas jahitan. */
vec3 fibre(vec2 at) {
  vec2 dx = dFdx(at), dy = dFdy(at);
  dx.x -= round(dx.x);
  dy.x -= round(dy.x);
  return textureGrad(uFibre, at, dx, dy).rgb;
}

vec4 cloud(vec3 p) {
  p = p * ${CLOUD}.0 + 0.5;
  vec3 cell = floor(p), t = fract(p);
  return texture(uCloud, (cell + t * t * (3.0 - 2.0 * t) - 0.5) / ${CLOUD}.0);
}`;
