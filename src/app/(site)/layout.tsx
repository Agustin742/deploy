import type { ReactNode } from "react";
import { PageTransition } from "@/features/site/ui/motion/page-transition";
import { Instrument_Sans, Newsreader } from "next/font/google";

// Fonts of the public site only: the tool keeps its own and never asks for these.
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument", display: "swap" });
const serif = Newsreader({ subsets: ["latin"], axes: ["opsz"], variable: "--font-newsreader", display: "swap" });

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${sans.variable} ${serif.variable}`}>
      {children}
      <PageTransition />
    </div>
  );
}
