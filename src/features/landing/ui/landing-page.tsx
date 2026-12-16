import type { ReactNode } from "react";
import { CoachingSection } from "./coaching-section";
import { FaqSection } from "./faq-section";
import { HeroSection } from "./hero-section";
import { FinalCta, LandingFooter } from "./landing-footer";
import { LandingHeader } from "./landing-header";
import { LandingMotion } from "./landing-motion";
import { PricingSection } from "./pricing-section";
import { ProductSection } from "./value-sections";
import "./landing.css";

/** `events` is the invitation to the events page; it comes from the database, so the page passes it in. */
export function LandingPage({ events }: { events?: ReactNode }) {
  return (
    <div className="landing" data-landing>
      <LandingMotion />
      <div className="lp-grain" aria-hidden="true" />
      <LandingHeader />
      <main>
        <HeroSection />
        <CoachingSection />
        <ProductSection />
        <PricingSection />
        {events}
        <FaqSection />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}
