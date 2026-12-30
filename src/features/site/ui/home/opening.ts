/**
 * Opening of the home: a line opens into a small picture of skin, and the picture takes the whole screen while the
 * name travels to its place in the menu. Then the slogan comes in. An inline script decides it before the first paint (`OPENING_SCRIPT`), so
 * the page never shows itself complete and then hides.
 */

const ATTRIBUTE = "data-site-opening";
const EASE = "cubic-bezier(.76, 0, .24, 1)";
const SETTLE = "cubic-bezier(.16, 1, .3, 1)";
/** With a slow connection the title does not wait for the scripts: the page shows itself without the opening. */
const GIVE_UP_MS = 2500;
/** The opening is played with the font of the system rather than late. */
const FONTS_LIMIT_MS = 600;

export const OPENING_SCRIPT = `(function(){
  var root = document.documentElement;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || scrollY > 40 || location.hash) return;
  root.setAttribute("${ATTRIBUTE}", "");
  window.siteOpeningTimeout = setTimeout(function () { root.removeAttribute("${ATTRIBUTE}"); }, ${GIVE_UP_MS});
})()`;

declare global {
  interface Window {
    siteOpeningTimeout?: number;
  }
}

export const isOpening = (): boolean => document.documentElement.hasAttribute(ATTRIBUTE);

interface OpeningParts {
  canvas: HTMLElement;
  /** The two words that travel. */
  words: HTMLElement[];
  header: HTMLElement;
  /** The name in the menu, where the words end. */
  brand: HTMLElement;
  titleLines: HTMLElement[];
  links: HTMLElement[];
  spring: string;
  signal: AbortSignal;
  /** The name starts its trip: the skin can take its place in the first screen. */
  onTravel(): void;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Where each word of the name is written in the menu. */
function brandWords(brand: HTMLElement): DOMRect[] {
  const text = document.createTreeWalker(brand, NodeFilter.SHOW_TEXT).nextNode() as Text;
  const space = text.data.indexOf(" ");
  return [[0, space], [space + 1, text.length]].map(([start, end]) => {
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, end);
    return range.getBoundingClientRect();
  });
}

function travelTo(word: HTMLElement, to: DOMRect): Promise<Animation> {
  const from = word.getBoundingClientRect();
  const shift = new DOMMatrix(getComputedStyle(word).transform).e;
  return word.animate(
    [
      { opacity: 1, transform: `translate(${shift}px, 0) scale(1)` },
      {
        opacity: 1,
        transform: `translate(${shift + to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`,
      },
    ],
    { duration: 950, easing: EASE, fill: "forwards" },
  ).finished;
}

const part = (word: HTMLElement, distance: number, easing: string) =>
  word.animate(
    [
      { opacity: 0, transform: "none" },
      { opacity: 1, offset: 0.25 },
      { opacity: 1, transform: `translateX(${distance}px)` },
    ],
    { duration: 850, easing, fill: "forwards" },
  );

/** Resolves when the first screen is in place. Leaving the page in the middle also finishes it. */
export async function playOpening(parts: OpeningParts): Promise<void> {
  const { canvas, words, header, brand, titleLines, links, spring, signal, onTravel } = parts;
  clearTimeout(window.siteOpeningTimeout);

  const small = window.innerWidth < 700;
  const gap = small ? 14 : 28;
  const halfWidth = small ? 46 : Math.min(window.innerWidth * 0.085, 150);
  const halfOpen = small ? 35 : 24;
  const cut = (vertical: number, half: number) => {
    const side = `calc(50% - ${half}px)`;
    return `inset(${vertical}% ${side} ${vertical}% ${side})`;
  };
  const clip = (from: string, to: string, duration: number, easing = EASE) =>
    canvas.animate({ clipPath: [from, to] }, { duration, easing, fill: "forwards" }).finished;

  const finish = () => {
    for (const element of [canvas, ...words]) element.getAnimations().forEach((animation) => animation.cancel());
    canvas.style.clipPath = "";
    document.documentElement.removeAttribute(ATTRIBUTE);
  };
  // React can stop the page and start it again at once (it always does in development). The opening is then played
  // by the new start, which clears this timer, instead of being given up for good.
  const stop = () => {
    window.siteOpeningTimeout = window.setTimeout(finish);
  };
  signal.addEventListener("abort", stop, { once: true });

  try {
    canvas.style.clipPath = cut(50, 1);
    await Promise.race([document.fonts.ready, wait(FONTS_LIMIT_MS)]);
    if (signal.aborted) return;
    await clip(cut(50, 1), cut(halfOpen, 1), 350);
    if (signal.aborted) return;
    words.forEach((word, i) => part(word, (i ? 1 : -1) * (halfWidth + gap), spring));
    await clip(cut(halfOpen, 1), cut(halfOpen, halfWidth), 850, spring);
    if (signal.aborted) return;
    await wait(150);
    if (signal.aborted) return;
    onTravel();
    const places = brandWords(brand);
    await Promise.all([
      clip(cut(halfOpen, halfWidth), "inset(0% 0px 0% 0px)", 850),
      ...words.map((word, i) => travelTo(word, places[i])),
    ]);
  } catch {
    // Cancelled animations reject: the page was left in the middle of the opening.
    return;
  }
  signal.removeEventListener("abort", stop);
  finish();

  // The words of the opening go away at once: the name of the menu has to be there already, and only its links fade in.
  header.animate({ opacity: [1, 1], visibility: ["visible", "visible"] }, { duration: 800 });
  [...header.children].forEach((child) => {
    if (!child.contains(brand)) child.animate({ opacity: [0, 1] }, { duration: 600, easing: "ease-out" });
  });
  titleLines.forEach((line, i) =>
    line.animate(
      { opacity: [0, 1], filter: ["blur(12px)", "blur(0)"], transform: ["translateY(.22em)", "none"] },
      { duration: 850, delay: i * 90, easing: SETTLE, fill: "backwards" },
    ),
  );
  links.forEach((link, i) =>
    link.animate(
      [{ opacity: 0, transform: "translateY(26px)", offset: 0 }],
      { duration: 800, delay: 100 + i * 80, easing: spring, fill: "backwards" },
    ),
  );
  await wait(400);
}
