import { buildProgram, makeTexture, rgb } from "./gl";
import { LETTER_FRAGMENT, LETTER_VERTEX, LETTERS } from "./letters-shader";
import { ambient, clamp, ease, isPlaying, lean, moveSpring, springAt, type Spring } from "./motion";

/** Kerapatan bentuk hurufnya: piksel tekstur per em. */
const SHARP = 320;
/** Ruang kosong di sekeliling tiap huruf, em. */
const PAD = 0.03;
/** Setengah tebal hurufnya dan bulatan tepinya, em. */
const BULK: [number, number] = [0.07, 0.036];
/** Tinggi sumbu putarnya dari garis alas, em: kira-kira separuh huruf kecil. */
const WAIST = 0.26;

type Glyph = { box: [number, number, number, number]; cut: [number, number, number, number] };
type Letter = {
  glyph: Glyph;
  /** Sumbu putarnya dari sudut kiri atas tulisannya, px CSS. */
  x: number;
  y: number;
  wait: number;
  life: number;
  yaw: Spring;
  pitch: Spring;
  rise: Spring;
};

/** Satu tulisan di halaman. `gone` memberi tahu seberapa jauh ia sudah pergi dari layar, 0 sampai 1. */
type Title = {
  host: HTMLElement;
  gone(place: DOMRect, size: number): number;
};
type Row = Title & { size: number; letters: Letter[]; place: DOMRect; seen: boolean; woken: boolean };

/** Jarak tiap titik ke titik terdekat yang nilainya nol, satu baris atau satu kolom sekali jalan
    (Felzenszwalb dan Huttenlocher, 2012). */
function spread(grid: Float32Array, start: number, stride: number, count: number, room: Rooms) {
  const { value, peak, edge } = room;
  peak[0] = 0;
  edge[0] = -Infinity;
  edge[1] = Infinity;
  value[0] = grid[start];
  for (let q = 1, k = 0; q < count; q++) {
    value[q] = grid[start + q * stride];
    let cross: number;
    do {
      const p = peak[k];
      cross = (value[q] - value[p] + q * q - p * p) / (q - p) / 2;
    } while (cross <= edge[k] && --k > -1);
    k++;
    peak[k] = q;
    edge[k] = cross;
    edge[k + 1] = Infinity;
  }
  for (let q = 0, k = 0; q < count; q++) {
    while (edge[k + 1] < q) k++;
    grid[start + q * stride] = value[peak[k]] + (q - peak[k]) ** 2;
  }
}
type Rooms = { value: Float64Array; peak: Uint16Array; edge: Float64Array };

/** Jarak ke tepi huruf dalam piksel, negatif di dalam. Piksel yang tertutup sebagian menandai tepi yang
    lewat di tengahnya, jadi hasilnya lebih halus dari pikselnya. */
function distances(ink: Uint8ClampedArray, wide: number, tall: number) {
  const [outside, inside] = [new Float32Array(wide * tall), new Float32Array(wide * tall)];
  for (let i = 0; i < outside.length; i++) {
    const a = ink[i * 4 + 3] / 255;
    outside[i] = a === 0 ? 1e9 : Math.max(0, 0.5 - a) ** 2;
    inside[i] = a === 1 ? 1e9 : Math.max(0, a - 0.5) ** 2;
  }
  const side = Math.max(wide, tall) + 1;
  const room = { value: new Float64Array(side), peak: new Uint16Array(side), edge: new Float64Array(side) };
  for (const grid of [outside, inside]) {
    for (let x = 0; x < wide; x++) spread(grid, x, wide, tall, room);
    for (let y = 0; y < tall; y++) spread(grid, y * wide, 1, wide, room);
  }
  return outside.map((value, i) => Math.sqrt(value) - Math.sqrt(inside[i]));
}

const breathe = () => new Promise((next) => setTimeout(next));

/** Nama di hero dan angka tahun sebagai huruf mutiara tiga dimensi. Tulisannya di halaman tetap ada: letak dan
    bentuk hurufnya diambil dari sana, lalu ia dibuat bening. Tiap huruf berputar pada sumbunya sendiri: berayun
    pelan, menoleh ke kursor, dan berputar penuh kalau diketuk. Semua tulisannya harus memakai huruf yang sama. */
export function openLetters(gl: WebGL2RenderingContext, titles: Title[]) {
  const program = buildProgram(gl, "huruf", LETTER_VERTEX, LETTER_FRAGMENT);
  const shapes = makeTexture(gl);
  const plain = rgb(getComputedStyle(document.documentElement).getPropertyValue("--chalk").trim());
  const glyphs = new Map<string, Glyph>();
  const rows: Row[] = titles.map((title) => ({
    ...title, size: 0, letters: [], place: new DOMRect(), seen: false, woken: false,
  }));
  let closed = false;
  const hand = { x: 0, y: 0, power: springAt(0) };

  /** Menggambar tiap huruf yang berbeda sekali, lalu mengubahnya jadi peta jarak. */
  async function carve() {
    const { fontWeight, fontFamily } = getComputedStyle(titles[0].host);
    const font = `${fontWeight} ${SHARP}px ${fontFamily}`;
    const used = [...new Set(titles.map(({ host }) => host.textContent!.replace(/\s/g, "")).join(""))];
    await document.fonts.load(font, used.join(""));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.font = font;
    const pad = Math.round(PAD * SHARP);
    const cells = used.map((sign) => {
      const ink = context.measureText(sign);
      const left = Math.ceil(ink.actualBoundingBoxLeft) + pad;
      const up = Math.ceil(ink.actualBoundingBoxAscent) + pad;
      const wide = left + Math.ceil(ink.actualBoundingBoxRight) + pad;
      const tall = up + Math.ceil(ink.actualBoundingBoxDescent) + pad;
      return { sign, left, up, wide, tall, middle: ink.width / 2 };
    });
    const wide = cells.reduce((sum, cell) => sum + cell.wide, 0);
    const tall = Math.max(...cells.map((cell) => cell.tall));
    const map = new Float32Array(wide * tall).fill(1);
    let x = 0;
    for (const cell of cells) {
      await breathe();
      if (closed) return;
      canvas.width = cell.wide;
      canvas.height = cell.tall;
      context.font = font;
      context.fillText(cell.sign, cell.left, cell.up);
      const far = distances(context.getImageData(0, 0, cell.wide, cell.tall).data, cell.wide, cell.tall);
      for (let y = 0; y < cell.tall; y++)
        for (let i = 0; i < cell.wide; i++) map[y * wide + x + i] = far[y * cell.wide + i] / SHARP;
      // Setengah piksel di tiap sisi supaya huruf tetangganya di tekstur tidak ikut terbaca.
      const [l, t] = [0.5, 0.5];
      const [r, b] = [cell.wide - 0.5, cell.tall - 0.5];
      glyphs.set(cell.sign, {
        box: [
          (l - cell.left - cell.middle) / SHARP,
          (cell.up - b) / SHARP - WAIST,
          (r - cell.left - cell.middle) / SHARP,
          (cell.up - t) / SHARP - WAIST,
        ],
        cut: [(x + l) / wide, b / tall, (x + r) / wide, t / tall],
      });
      x += cell.wide;
    }
    gl.bindTexture(gl.TEXTURE_2D, shapes);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, wide, tall, 0, gl.RED, gl.FLOAT, map);
    // Letak hurufnya baru benar setelah gerak pembukanya selesai.
    const opening = titles[0].host.getAnimations({ subtree: true });
    await Promise.all(opening.map(({ finished }) => finished.catch(() => {})));
    if (!closed) measure();
  }

  function measure() {
    if (!glyphs.size) return;
    const pen = document.createElement("canvas").getContext("2d")!;
    const range = document.createRange();
    for (const row of rows) {
      const style = getComputedStyle(row.host);
      const { left: startX, top: startY } = row.host.getBoundingClientRect();
      row.size = parseFloat(style.fontSize);
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const { fontBoundingBoxAscent: ascent } = pen.measureText("A");
      const walker = document.createTreeWalker(row.host, NodeFilter.SHOW_TEXT);
      const places: { sign: string; x: number; y: number }[] = [];
      while (walker.nextNode()) {
        const text = walker.currentNode as Text;
        for (let i = 0; i < text.length; i++) {
          const sign = text.data[i];
          if (!glyphs.has(sign)) continue;
          range.setStart(text, i);
          range.setEnd(text, i + 1);
          const { left, top } = range.getBoundingClientRect();
          places.push({
            sign,
            x: left - startX + pen.measureText(sign).width / 2,
            y: top - startY + ascent - WAIST * row.size,
          });
        }
      }
      row.letters = places.slice(0, LETTERS).map(({ sign, x, y }, i) => ({
        ...(row.letters[i] ?? {
          wait: 0.1 + i * 0.075, life: 0, yaw: springAt(0), pitch: springAt(0), rise: springAt(0),
        }),
        glyph: glyphs.get(sign)!,
        x,
        y,
      }));
    }
  }

  const nearest = (x: number, y: number) => {
    let best: { letter: Letter; side: number } | null = null;
    let reach = 0.42;
    for (const { woken, seen, letters, place, size } of rows) {
      if (!woken || !seen) continue;
      for (const letter of letters) {
        const side = x - place.left - letter.x;
        const gap = Math.hypot(side, (place.top + letter.y - y) * 0.7) / size;
        if (gap < reach) [best, reach] = [{ letter, side }, gap];
      }
    }
    return best;
  };

  const carved = carve();

  return {
    /** Selesai begitu hurufnya bisa digambar. */
    carved,
    measure,
    /** Kursor atau jari di layar. `power` 0 berarti ia pergi. */
    touch(x: number, y: number, power: number) {
      const swept = clamp(x - hand.x, -60, 60) * 0.028;
      if (power && hand.power.to)
        for (const { seen, letters, place, size } of rows) {
          if (!seen) continue;
          for (const letter of letters) {
            const gap = Math.hypot(place.left + letter.x - x, place.top + letter.y - y) / size;
            letter.yaw.speed += swept * Math.exp(-((gap / 0.42) ** 2));
          }
        }
      if (power) [hand.x, hand.y] = [x, y];
      hand.power.to = power;
    },
    tap(x: number, y: number) {
      const found = nearest(x, y);
      if (found) found.letter.yaw.at -= Math.PI * 2 * (found.side < 0 ? -1 : 1);
      return Boolean(found);
    },
    /** `height` adalah tinggi layar. */
    step(dt: number, height: number) {
      if (!glyphs.size || !program.ready()) return false;
      const { pace, time } = ambient;
      let moving = moveSpring(hand.power, dt, 1.2, 0.9);
      let any = false;
      for (const row of rows) {
        const { host, letters, size } = row;
        if (!letters.length) continue;
        const place = (row.place = host.getBoundingClientRect());
        row.seen = place.bottom > -size && place.top < height + size;
        // Berputar masuk begitu tulisannya benar-benar terlihat, bukan waktu baru menyentuh tepi layar.
        row.woken ||= place.top < height - size * 0.6 && place.bottom > 0;
        if (!row.seen || !row.woken) continue;
        any = true;
        const gone = row.gone(place, size) * pace;
        const middle = (letters.length - 1) / 2;
        letters.forEach((letter, i) => {
          const { yaw, pitch, rise } = letter;
          if (letter.wait > 0) {
            letter.wait -= dt;
            moving = true;
            // Gelombang pembuka: huruf demi huruf timbul sambil berputar sekali.
            if (letter.wait <= 0 && isPlaying()) yaw.at = -Math.PI * 2;
            if (letter.wait > 0) return;
          }
          if (letter.life < 1) {
            letter.life = Math.min(1, letter.life + dt / 1.1);
            moving = true;
          }
          const dx = (hand.x - place.left - letter.x) / size;
          const dy = (hand.y - place.top - letter.y) / size;
          const near = hand.power.at * Math.exp(-(dx * dx + dy * dy) / 0.9);
          yaw.to = -0.15 + 0.1 * Math.sin(time * 0.62 - i * 0.6) * pace + clamp(dx, -1, 1) * near * 0.9;
          yaw.to += gone * 0.9 * ((i - middle) / middle);
          pitch.to = 0.04 * Math.sin(time * 0.47 - i * 0.8) * pace + clamp(dy, -1, 1) * near * 0.6 - gone * 0.7;
          rise.to = near * 0.2 - gone * 0.5 * (1 + (i % 3) * 0.35);
          const turning = moveSpring(yaw, dt, 0.62, 0.5);
          const tipping = moveSpring(pitch, dt, 0.8, 0.6);
          const rising = moveSpring(rise, dt, 0.9, 0.6);
          moving ||= turning || tipping || rising;
        });
      }
      return moving || (any && pace > 0);
    },
    draw({ width, height, density, ramp, silk, frame }: {
      width: number;
      height: number;
      density: number;
      ramp: WebGLTexture;
      silk: WebGLTexture;
      frame: number[];
    }) {
      const visible = rows.filter(({ seen, woken }) => seen && woken);
      if (!visible.length || closed) return;
      const eye = { x: width * (0.5 + lean.x.at * 0.2), y: Math.min(height, width) * (0.52 + lean.y.at * 0.2) };
      const { at, id } = program;
      gl.useProgram(id);
      gl.bindVertexArray(null);
      gl.uniform2f(at("uEye"), eye.x, eye.y);
      gl.uniform2fv(at("uBulk"), BULK);
      const sun = [-0.62 + lean.x.at * 0.7, 0.62 - lean.y.at * 0.6, 0.85];
      const bright = Math.hypot(...sun);
      gl.uniform3fv(at("uSun"), sun.map((part) => part / bright));
      gl.uniform3fv(at("uPlain"), plain);
      gl.uniform4fv(at("uFrame"), frame);
      [ramp, silk, shapes].forEach((texture, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(at(["uRamp", "uSilk", "uShapes"][i]), i);
      });
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.CULL_FACE);
      for (const { host, letters, place, size } of visible) {
        // Yang paling jauh dari mata digambar lebih dulu, karena sisi belakangnya tertutup tetangganya.
        const order = letters
          .map((letter) => ({ ...letter, x: letter.x + place.left, y: letter.y + place.top }))
          .sort((a, b) => Math.abs(b.x - eye.x) - Math.abs(a.x - eye.x));
        gl.uniform4f(at("uView"), width, height, 1150, size);
        gl.uniform1f(at("uPixel"), 1 / (density * size));
        gl.uniform4f(at("uLamp"), hand.x, hand.y, size * 0.9, hand.power.at);
        gl.uniform4fv(at("uPlace"), order.flatMap(({ x, y, rise, life }) => [x, y, rise.at * size, ease(0, 1, life)]));
        gl.uniform3fv(at("uTurn"), order.flatMap(({ yaw, pitch }) => [pitch.at, yaw.at, 0]));
        gl.uniform4fv(at("uBox"), order.flatMap(({ glyph }) => glyph.box));
        gl.uniform4fv(at("uCut"), order.flatMap(({ glyph }) => glyph.cut));
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 14, order.length);
        host.dataset.live = "";
      }
      gl.disable(gl.CULL_FACE);
    },
    /** Tulisan aslinya tampil lagi. */
    close() {
      closed = true;
      for (const { host } of rows) delete host.dataset.live;
    },
  };
}
