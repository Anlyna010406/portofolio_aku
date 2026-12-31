import { ProjectBrowser } from "./project-browser";

export function Work() {
  return (
    <section id="work" className="work">
      <div className="section">
        <ProjectBrowser>
          <h2>Proyek pilihan</h2>
          <p>
            Dari pemodelan data hingga perjalanan pengguna. Buka tiap proyek
            untuk melihat bagian yang saya kerjakan
            <span className="when-live">, atau putar dulu planetnya</span>.
          </p>
        </ProjectBrowser>
        <p className="work-note">
          Planetnya ilustrasi dari tema tiap proyek, bukan tampilan produknya.
        </p>
      </div>
    </section>
  );
}
