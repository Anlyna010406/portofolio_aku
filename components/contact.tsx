import Image from "next/image";
import {
  CV_PATH,
  EMAIL,
  LINKEDIN_URL,
  PORTFOLIO_PATH,
} from "@/lib/site";
import dawn from "@/public/assets/langit/fajar.webp";
import { CopyEmail } from "./copy-email";
import { VenusRose } from "./venus-rose";

export function Contact() {
  const [user, domain] = EMAIL.split("@");
  return (
    <section id="contact" className="contact">
      <Image className="contact-dawn" src={dawn} alt="" sizes="(max-width: 760px) max(310vw, 1530px), 100vw" />
      <div className="section contact-grid">
        <div className="contact-text">
          <h2>Punya proyek atau ide soal data dan desain?</h2>
          <p>Mari mulai dengan sebuah percakapan.</p>
          <a className="contact-email" href={`mailto:${EMAIL}`}>
            {user}
            <wbr />@{domain}
          </a>
          <CopyEmail />
          <ul className="contact-links">
            <li>
              <a
                className="text-link"
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
              </a>
            </li>
            <li>
              <a className="text-link" href={CV_PATH} download>
                Unduh CV (PDF)
              </a>
            </li>
            <li>
              <a className="text-link" href={PORTFOLIO_PATH} download>
                Unduh portofolio (PDF)
              </a>
            </li>
          </ul>
        </div>
        <VenusRose />
      </div>
      <footer data-tone="light">
        <div className="section">
          <p className="footer-line" lang="en">
            A little logic, a little creativity.
          </p>
          <a className="text-link" href="#home">
            Kembali ke atas
          </a>
          <p className="footer-sky">
            Langit di puncak halaman ini sungguhan: Tangerang, 15 Agustus 2024
            pukul 20.00, bulan pertama saya kuliah.{" "}
            <span className="when-live">
              Makin ke bawah, langitnya berputar ke utara melewati Orion.{" "}
            </span>
            Data bintangnya dari Yale Bright Star Catalogue dan HYG, relief
            Bulannya dari NASA (
            <a href="/assets/langit/SUMBER.txt">sumber dan lisensi</a>).
          </p>
        </div>
      </footer>
    </section>
  );
}
