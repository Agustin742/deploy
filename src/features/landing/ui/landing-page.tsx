import { FaqSection } from "./faq-section";
import { HeroSection } from "./hero-section";
import { FinalCta, LandingFooter } from "./landing-footer";
import { LandingHeader } from "./landing-header";
import { LandingMotion } from "./landing-motion";
import { PlatformMarquee } from "./marquee";
import { PricingSection } from "./pricing-section";
import { ProductSection, ValueStrip } from "./value-sections";
import "./landing.css";

export function LandingPage() {
  return (
    <div className="landing" data-landing>
      <LandingMotion />
      <div className="lp-grain" aria-hidden="true" />
      <LandingHeader />
      <main>
        <HeroSection />
        <PlatformMarquee />
        <ValueStrip />
        <ProductSection />
        <PricingSection />
        <FaqSection />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}
