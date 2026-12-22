import { Kalam, Mansalva, Sedgwick_Ave } from "next/font/google";

// Handwriting for the notes, only fetched when the board is on screen.
const mansalva = Mansalva({ subsets: ["latin"], weight: "400", variable: "--font-hand-a", display: "swap", preload: false });
const sedgwick = Sedgwick_Ave({ subsets: ["latin"], weight: "400", variable: "--font-hand-b", display: "swap", preload: false });
const kalam = Kalam({ subsets: ["latin"], weight: "400", variable: "--font-hand-c", display: "swap", preload: false });

export const handFonts = `${mansalva.variable} ${sedgwick.variable} ${kalam.variable}`;

/** Each person always writes with the same hand. */
export const handOf = (personId: number) => `var(--font-hand-${"abc"[personId % 3]}), cursive`;
