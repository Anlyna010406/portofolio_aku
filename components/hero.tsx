import { GlassButton } from "@zakisheriff/liquid-glass";
import { getImageProps } from "next/image";
import skyPhone from "@/public/assets/langit/bima-sakti-ponsel.webp";
import sky from "@/public/assets/langit/bima-sakti.webp";
import { EMAIL, LINKEDIN_URL } from "@/lib/site";
import { HeroFigure } from "./hero-figure";
import { Arrow, LinkedInIcon, MailIcon } from "./icons";

/** Langit yang melebar untuk layar lebar, langit yang tegak untuk ponsel. */
function Sky() {
  const common = { alt: "", sizes: "100vw", quality: 88 };
  const wide = getImageProps({ ...common, src: sky }).props;
  const { srcSet, ...phone } = getImageProps({
    ...common,
    src: skyPhone,
    loading: "eager",
    fetchPriority: "high",
  }).props;

  return (
    <picture>
      <source
        media="(min-width: 761px)"
        srcSet={wide.srcSet}
        width={sky.width}
        height={sky.height}
      />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- alt kosong datang dari getImageProps */}
      <img {...phone} srcSet={srcSet} className="hero-sky" />
    </picture>
  );
}

export function Hero() {
  return (
    <section className="hero" id="home">
      <Sky />
      <div className="hero-stage">
        <h1 className="hero-name">
          <span>Annisa</span> <span>Illiyina</span>
        </h1>
        <HeroFigure />
        <div className="hero-copy">
          <p>
            Mahasiswa Sistem Informasi di Universitas Multimedia Nusantara. Saya
            merangkai data, sistem, dan desain menjadi pengalaman digital yang
            lebih mudah dipahami.
          </p>
          <div className="hero-actions">
            <GlassButton className="hero-button is-main" variant="filled" href="#work">
              Jelajahi proyek <Arrow />
            </GlassButton>
            <GlassButton className="hero-button" variant="clear" href="#about">
              Kenali saya
            </GlassButton>
            <div className="hero-socials">
              <GlassButton
                variant="clear"
                href={LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                title="LinkedIn"
                icon={<LinkedInIcon />}
              />
              <GlassButton
                variant="clear"
                href={`mailto:${EMAIL}`}
                aria-label="Email"
                title="Email"
                icon={<MailIcon />}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
