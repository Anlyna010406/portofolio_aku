import Image from "next/image";
import { TOOLKIT } from "@/lib/profile";
import horizon from "@/public/assets/langit/bulan-cakrawala.webp";
import dusk from "@/public/assets/langit/bulan-senja.webp";
import { MoonPortrait } from "./moon-portrait";

/** Turun ke permukaan Bulan: cakrawalanya jadi tepi atas, garis malamnya jadi tepi bawah. */
export function About() {
  return (
    <section id="about" className="about">
      <div className="about-ground" data-tone="light">
        <Image className="about-horizon" src={horizon} alt="" sizes="100vw" />
      </div>
      <div className="section about-grid">
        <MoonPortrait />
        <div className="about-text">
          <h2>Senang memahami cara sesuatu bekerja.</h2>
          <p>
            Minat saya ada pada basis data dan solusi berbasis data. Pengalaman
            saya mencakup administrasi, analisis sistem, desain UI/UX, serta
            proyek akademik pemodelan data.
          </p>
          <p>
            Saya terbiasa menghubungkan kebutuhan pengguna dengan alur sistem,
            dokumentasi, dan detail yang perlu dikerjakan tim.
          </p>
          <dl className="education">
            <div>
              <dt>Kuliah</dt>
              <dd>S1 Sistem Informasi, Universitas Multimedia Nusantara</dd>
            </div>
            <div>
              <dt>Sejak</dt>
              <dd>Agustus 2024, fokus basis data</dd>
            </div>
            <div>
              <dt>IPK</dt>
              <dd>3,59 dari 4,00</dd>
            </div>
          </dl>
        </div>
        <dl className="toolkit">
          {TOOLKIT.map(({ label, tools }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{tools}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="about-dusk">
        <Image src={dusk} alt="" sizes="(max-width: 760px) 720px, 100vw" />
      </div>
    </section>
  );
}
