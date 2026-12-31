import { About } from "@/components/about";
import { Contact } from "@/components/contact";
import { GlassTouchScroll } from "@/components/glass-touch-scroll";
import { Hero } from "@/components/hero";
import { Intro } from "@/components/intro";
import { Journey } from "@/components/journey";
import { LivingSky } from "@/components/living-sky";
import { MotionToggle } from "@/components/motion-toggle";
import { SiteHeader } from "@/components/site-header";
import { SmoothScroll } from "@/components/smooth-scroll";
import { Work } from "@/components/work";

export default function Home() {
  return (
    <>
      <Intro />
      <SmoothScroll />
      <GlassTouchScroll />
      <SiteHeader />
      <LivingSky />
      <MotionToggle />
      <main id="page">
        <Hero />
        <Work />
        <About />
        <Journey />
        <Contact />
      </main>
      <div id="planets" className="planets" aria-hidden="true" />
    </>
  );
}
