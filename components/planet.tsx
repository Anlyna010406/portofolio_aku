import Image from "next/image";
import type { Ref } from "react";
import type { Project } from "@/lib/projects";
import digitask from "@/public/assets/langit/planet-digitask.webp";
import fathanaya from "@/public/assets/langit/planet-fathanaya.webp";
import grafika from "@/public/assets/langit/planet-grafika.webp";
import tsunami from "@/public/assets/langit/planet-tsunami.webp";

/* Riak gempa di planet air, bulan dari titik cetak yang membesar seiring progres magang, dua bintang yang
   terhubung sehelai serat seperti pelanggan dan freelancer, dan planet berlipat kain dengan selendang. */
const PLANETS = { tsunami, grafika, digitask, fathanaya };

/** Gambar diam planetnya. Begitu lib/planet.ts siap, planet 3D-nya menempati tempat yang sama. */
export function Planet({
  id,
  sizes,
  ref,
}: {
  id: Project["id"];
  sizes: string;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} className="planet">
      <Image src={PLANETS[id]} alt="" sizes={sizes} />
    </div>
  );
}
