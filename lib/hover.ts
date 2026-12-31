import { ambient, lean, moveSpring, springAt, stirring } from "./motion";

/** Letak Annisa dari tempat diamnya di hero, px CSS. */
export const hover = { x: 0, y: 0, roll: 0 };

const hop = springAt(0);
const spin = springAt(0);

/** Lompatan kecil waktu fotonya diketuk. */
export function leap(way: number) {
  hop.speed -= 5.2;
  spin.speed += way * 0.55;
}

/** Fotonya melayang sebagai satu lembar utuh. `tall` adalah tingginya, `gone` seberapa jauh heronya sudah
    digulir pergi. Mengembalikan true selama masih bergerak. */
export function floatOn(dt: number, tall: number, gone: number) {
  const { time, pace } = ambient;
  const hopping = moveSpring(hop, dt, 0.85, 0.34);
  const spinning = moveSpring(spin, dt, 0.7, 0.3);
  const across = tall / 100;
  hover.x = (Math.sin(time * 0.43) * 0.7 * pace - lean.x.at * 2.1) * across;
  hover.y = ((Math.sin(time * 0.85) * 1.15 + Math.sin(time * 0.51 + 1) * 0.55) * pace - lean.y.at * 1.1) * across;
  hover.y += hop.at * tall * 0.12;
  hover.roll = 0.017 * Math.sin(time * 0.62 + 0.5) * pace + spin.at * 0.35 + gone * 0.05;
  return hopping || spinning || stirring();
}
