import { buildProgram, fetchBitmap, makeTexture, rgb } from "./gl";
import { ambient, clamp, ease, isPlaying, lean, moveSpring, springAt } from "./motion";
import { HOLES, MOON, MOON_VERTEX } from "./moon-shader";

type Vec = [number, number, number];

const degrees = (value: number) => (value * Math.PI) / 180;

/** Tiga arah di satu tempat di Bulan: timur, utara, dan tegak lurus permukaannya. */
function frame(latitude: number, longitude: number): [Vec, Vec, Vec] {
  const [cy, sy] = [Math.cos(latitude), Math.sin(latitude)];
  const [cx, sx] = [Math.cos(longitude), Math.sin(longitude)];
  return [[-sx, cx, 0], [-sy * cx, -sy * sx, cy], [cy * cx, cy * sx, sy]];
}

/** Titik tengah peta reliefnya, sama dengan yang dipakai waktu petanya dibuat. */
const MAP = frame(degrees(-47), degrees(-2));
/** Yang dilihat di cakrawala (selatan di atas) dan di garis malam. */
const TOP = { latitude: degrees(8), longitude: degrees(-8), spin: -1 };
const LOW = { latitude: degrees(-38), longitude: degrees(5), spin: 1 };

/** Dari arah di layar ke arah di peta, kolom demi kolom. */
function view(latitude: number, longitude: number, spin: number) {
  const [east, north, out] = frame(latitude, longitude);
  return [east.map((v) => v * spin), north.map((v) => v * spin), out].flatMap((axis) =>
    MAP.map((row) => row[0] * axis[0] + row[1] * axis[1] + row[2] * axis[2]),
  );
}

type Hole = { x: number; y: number; size: number; age: number };
/** Lama batunya jatuh, detik. Sama dengan di shadernya. */
const FALL = 0.42;

/** Bagian Tentang sebagai permukaan Bulan yang hidup. Mataharinya mengikuti kursor, garis malamnya merambat naik
    mengikuti gulir, Bulannya berayun pelan seperti librasi aslinya, dan ketukan di tanahnya meninggalkan kawah. */
export function openMoon(gl: WebGL2RenderingContext, host: HTMLElement, wake: () => void) {
  const program = buildProgram(gl, "bulan", MOON_VERTEX, MOON);
  const relief = makeTexture(gl, { mips: true });
  const style = getComputedStyle(document.documentElement);
  const [pearl, night] = ["--pearl", "--night"].map((name) => rgb(style.getPropertyValue(name).trim()));
  const sharpen = gl.getExtension("EXT_texture_filter_anisotropic");
  let asked = false;
  let ready = false;
  let live = false;
  let closed = false;
  let width = 1;
  let top = 1e6;
  let bottom = 1e6;
  let dusk = 1;
  let roll = 0;
  let shift = -0.4;
  let greeted = false;
  let holes: Hole[] = [];
  const hand = { x: springAt(0.2), y: springAt(0), power: springAt(0), on: false, screen: [0, 0] };

  /** Reliefnya baru diambil waktu pengunjung hampir sampai di sini. */
  async function load() {
    asked = true;
    try {
      const map = await fetchBitmap("/assets/langit/bulan-relief.webp");
      if (closed) return;
      gl.bindTexture(gl.TEXTURE_2D, relief);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, map);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 4);
      if (sharpen) gl.texParameteri(gl.TEXTURE_2D, sharpen.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      gl.generateMipmap(gl.TEXTURE_2D);
      map.close();
      ready = true;
      wake();
    } catch {
      // Tanpa petanya, gambar Bulan yang diam tetap dipakai.
    }
  }

  const drop = (x: number, y: number, size: number) => {
    holes = [...holes.slice(1 - HOLES), { x, y, size, age: isPlaying() ? -FALL : 9 }];
  };

  return {
    measure() {
      const box = host.getBoundingClientRect();
      width = box.width;
      top = box.top + window.scrollY;
      bottom = top + box.height;
      dusk = host.querySelector(".about-dusk")!.clientHeight;
    },
    /** Sedang terlihat di layar. */
    seen(height: number) {
      const scroll = window.scrollY;
      if (!asked && scroll + height * 2.4 > top) void load();
      if (!program.ready() || !ready) return false;
      if (!live) {
        // Sejak sebelum terlihat, supaya browser tidak ikut melukis gambar diamnya.
        live = true;
        host.dataset.live = "";
      }
      return scroll + height > top && scroll < bottom;
    },
    /** Baris layar yang tidak tertutup Bulan: di atas cakrawalanya dan di bawah garis malamnya. Hanya di situ
        langitnya perlu digambar. */
    bare(height: number) {
      const sky = top + width * 0.14 - window.scrollY;
      const night = bottom - dusk * 0.13 - window.scrollY;
      return { from: sky > 0 ? 0 : Math.max(0, night), to: night < height ? height : Math.min(height, sky) };
    },
    touch(x: number, y: number, on: boolean) {
      hand.on = on;
      if (on) hand.screen = [x, y];
    },
    /** Ketukan di tanah. Mengembalikan true kalau kena Bulannya. */
    tap(x: number, y: number) {
      const [u, v] = [x / width, (y + window.scrollY - top) / width];
      if (!ready || Math.hypot(u - 0.5, v - 1.1) > 1.09 && v < 0.5) return false;
      drop(u, v, Math.max(0.013, 13 / width) * (0.8 + Math.random() * 0.5));
      return true;
    },
    step(dt: number, height: number) {
      const playing = isPlaying();
      const { pace } = ambient;
      const scroll = window.scrollY;
      const [x, y] = [hand.screen[0] / width, (hand.screen[1] + scroll - top) / width];
      const over = playing && hand.on && y > -0.15 && y < (bottom - top) / width + 0.1;
      // Lampunya menyala di tempat kursornya, bukan terbang dari letak lamanya.
      if (over && hand.power.at < 0.02) [hand.x.at, hand.y.at] = [x, y];
      if (over) [hand.x.to, hand.y.to] = [x, y];
      hand.power.to = over ? 1 : 0;
      const moving = [
        moveSpring(hand.x, dt, 1.3, 0.9),
        moveSpring(hand.y, dt, 1.3, 0.9),
        moveSpring(hand.power, dt, 0.8, 1),
      ].some(Boolean);
      if (playing) {
        const ease_ = 1 - Math.exp(-dt / 0.12);
        const passed = (scroll + height / 2 - top) / height;
        roll += (clamp(passed, -0.6, 1.3) * 9 - 3 - roll) * ease_;
        const sunk = clamp((scroll + height - bottom + dusk) / (dusk + height * 0.4), 0, 1);
        shift += (-0.44 + 0.86 * sunk - shift) * ease_;
        if (!greeted && scroll + height * 0.55 > top) {
          greeted = true;
          drop(0.74, 0.1, Math.max(0.013, 11 / width));
        }
      } else if (!greeted) {
        shift = 0;
      }
      let falling = false;
      for (const hole of holes) {
        if (hole.age > 6) continue;
        falling = true;
        // Batunya sudah telanjur jatuh, jadi ia menyelesaikan jatuhnya walau geraknya dijeda.
        hole.age += dt;
      }
      return moving || falling || pace > 0;
    },
    draw({ width: wide, height, density, ramp, noise }: {
      width: number;
      height: number;
      density: number;
      ramp: WebGLTexture;
      noise: WebGLTexture;
    }) {
      const { at, id } = program;
      const { pace, time } = ambient;
      const above = top - window.scrollY;
      gl.useProgram(id);
      gl.bindVertexArray(null);
      [ramp, noise, relief].forEach((texture, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(at(["uRamp", "uNoise", "uRelief"][i]), i);
      });
      gl.activeTexture(gl.TEXTURE0);
      const edge = (y: number) => 1 - (clamp(y, 0, height) / height) * 2;
      const falling = holes.some(({ age }) => age < 0);
      gl.uniform2f(at("uBand"), edge(falling ? 0 : above), edge(above + bottom - top));
      gl.uniform4f(at("uSize"), wide, height, density, above);
      gl.uniform4f(at("uLand"), (bottom - top) / width, dusk / width, Math.max(1, dusk / 0.42 / width), time);
      const rock = { x: 4.5 * Math.sin(time * 0.11), y: 2.5 * Math.sin(time * 0.083 + 1) };
      const turn = (base: typeof TOP, up: number, side: number) =>
        view(base.latitude + degrees(up), base.longitude + degrees(side), base.spin);
      gl.uniformMatrix3fv(at("uTop"), false, turn(TOP, roll + rock.y - lean.y.at * 1.6, rock.x - lean.x.at * 2.4));
      gl.uniformMatrix3fv(at("uLow"), false, turn(LOW, lean.y.at * 1.4, rock.x * 0.5 + lean.x.at * 2));
      const swing = lean.x.at * 0.8 + 0.3 * Math.sin(time * 0.13) * pace;
      const [cos, sin] = [Math.cos(swing), Math.sin(swing)];
      const base = [-0.943, 0.105, 0.314];
      gl.uniform3f(at("uSun"), base[0] * cos + base[1] * sin, base[1] * cos - base[0] * sin, base[2]);
      gl.uniform4f(at("uLamp"), hand.x.at, hand.y.at, 0.17, ease(0, 1, hand.power.at));
      const side = -0.45 + lean.x.at * 0.9 + 0.25 * Math.sin(time * 0.17) * pace;
      gl.uniform4f(at("uDusk"), Math.sin(side), Math.cos(side), shift, ease(0, 1, hand.power.at));
      gl.uniform4fv(
        at("uHoles"),
        Array.from({ length: HOLES }, (_, i) => holes[i]).flatMap((hole) =>
          hole ? [hole.x, hole.y, hole.size, hole.age] : [0, 0, 0, 0],
        ),
      );
      gl.uniform3fv(at("uPearl"), pearl);
      gl.uniform3fv(at("uNight"), night);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** Gambar Bulan yang diam tampil lagi. */
    close() {
      closed = true;
      delete host.dataset.live;
    },
  };
}
