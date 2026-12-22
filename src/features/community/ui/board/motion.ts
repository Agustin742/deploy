/** Paper moves only for who accepts motion (and where the browser can animate). */
export const isCalm = () => typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("animate" in Element.prototype);

const done = (animation: Animation) => animation.finished.catch(() => undefined);
export const all = (animations: Animation[]) => Promise.all(animations.map(done));

const pose = (x: number, y: number, scale: number, rx = 0, ry = 0, rz = 0) =>
  `translate(${x}px,${y}px) perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${scale})`;

const centre = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2] as const;
export const sheetOf = (note: Element) => note.querySelector<HTMLElement>("[data-sheet]")!;
const tiltOf = (note: HTMLElement) => parseFloat(note.style.getPropertyValue("--r")) || 0;

/** How to draw the held paper so that it sits exactly where it hangs on the board. */
function hangs(onBoard: HTMLElement, held: HTMLElement) {
  const [from, to] = [sheetOf(onBoard), sheetOf(held)];
  const [ax, ay] = centre(from.getBoundingClientRect());
  const [bx, by] = centre(to.getBoundingClientRect());
  held.style.transformOrigin = `50% ${to.offsetHeight / 2}px`;
  return { x: ax - bx, y: ay - by, scale: from.offsetWidth / to.offsetWidth, tilt: tiltOf(onBoard) };
}

/** The folded part swings down from the crease, and catches the light as it opens. */
export const unfold = (flap: HTMLElement, delay = 0): Animation[] => [
  flap.animate(
    [
      { transform: "perspective(1100px) rotateX(-94deg)", easing: "cubic-bezier(.3,0,.35,1)" },
      { transform: "perspective(1100px) rotateX(9deg)", offset: 0.68, easing: "ease-in-out" },
      { transform: "perspective(1100px) rotateX(-3deg)", offset: 0.87, easing: "ease-out" },
      { transform: "perspective(1100px) rotateX(0)" },
    ],
    { duration: 560, delay, fill: "backwards" },
  ),
  flap.animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 480, delay, fill: "backwards", easing: "ease-out", pseudoElement: "::after" }),
];

export interface HeldParts {
  held: HTMLElement;
  veil: HTMLElement;
  under: HTMLElement;
}

/** The pin comes out and falls, the sheet drops loose and comes to the hand. The paper never changes size on purpose. */
export function pickUp(onBoard: HTMLElement, { held, veil, under }: HeldParts, loosePin: HTMLElement): Animation[] {
  const pin = onBoard.querySelector("[data-pin]")!.getBoundingClientRect();
  Object.assign(loosePin.style, { left: `${pin.left}px`, top: `${pin.top}px` });
  loosePin.style.setProperty("--p", onBoard.style.getPropertyValue("--p"));
  const { x, y, scale, tilt } = hangs(onBoard, held);
  const side = x > 0 ? 1 : -1;
  return [
    loosePin.animate(
      [
        { transform: "none", easing: "cubic-bezier(.2,.8,.3,1)" },
        { transform: "translate(5px,-26px) scale(1.35)", offset: 0.3, easing: "cubic-bezier(.5,0,.9,.6)" },
        { transform: `translate(${side * 46}px,${window.innerHeight - pin.top + 40}px) rotate(200deg) scale(1.2)` },
      ],
      { duration: 760, fill: "both" },
    ),
    held.animate(
      [
        { transform: pose(x, y, scale, 0, 0, tilt), easing: "cubic-bezier(.4,0,.7,.6)" },
        { transform: pose(x, y, scale, 0, 0, tilt), offset: 0.13, easing: "cubic-bezier(.4,0,.8,.7)" },
        { transform: pose(x + side * 5, y + 26, scale, -16, side * 5, tilt + side * 5), offset: 0.32, easing: "cubic-bezier(.35,0,.3,1)" },
        { transform: pose(x * 0.3, y * 0.3 - 14, 1, 15, side * -13, side * -3.5), offset: 0.66, easing: "cubic-bezier(.3,0,.3,1)" },
        { transform: pose(0, 0, 1, -3, side * 2, side * 0.8), offset: 0.87, easing: "ease-out" },
        { transform: pose(0, 0, 1) },
      ],
      { duration: 820, fill: "backwards" },
    ),
    under.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: 700, fill: "backwards", easing: "ease-out" }),
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: 90, fill: "backwards", easing: "ease-out" }),
  ];
}

/** Folds the paper and takes it back to its place. */
export function putBack(onBoard: HTMLElement, { held, veil, under }: HeldParts): Animation[] {
  const { x, y, scale, tilt } = hangs(onBoard, held);
  const flap = held.querySelector<HTMLElement>("[data-flap]");
  return [
    under.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "forwards" }),
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 160, fill: "both", easing: "ease-in" }),
    ...(flap
      ? [
          flap.animate(
            [
              { transform: "perspective(1100px) rotateX(0)", visibility: "visible" },
              { transform: "perspective(1100px) rotateX(-94deg)", visibility: "hidden" },
            ],
            { duration: 210, fill: "forwards", easing: "cubic-bezier(.5,0,.9,.6)" },
          ),
        ]
      : []),
    held.animate(
      [
        { transform: pose(0, 0, 1), easing: "cubic-bezier(.4,0,.5,1)" },
        { transform: pose(x * 0.75, y * 0.75 - 10, scale, 12, 7, -tilt), offset: 0.65, easing: "cubic-bezier(.3,0,.3,1)" },
        { transform: pose(x, y, scale, 0, 0, tilt) },
      ],
      { duration: 430, delay: flap ? 150 : 0, fill: "both" },
    ),
  ];
}

/** The pin goes in again and the paper settles. */
export function pinAgain(onBoard: HTMLElement) {
  onBoard.querySelector("[data-pin]")?.animate(
    [
      { transform: "translate(8px,-30px) scale(1.5)", opacity: 0 },
      { transform: "none", opacity: 1, offset: 0.55 },
      { transform: "scale(.9)", offset: 0.75 },
      { transform: "none" },
    ],
    { duration: 260, easing: "cubic-bezier(.5,0,.8,.6)" },
  );
  onBoard.animate([{ rotate: "0deg" }, { rotate: "1.6deg" }, { rotate: "-.9deg" }, { rotate: "0deg" }], { duration: 460, delay: 120, easing: "ease-out" });
}

/** The front poster goes over the pin; what is left on the board is the next one. */
export async function flipAway(poster: HTMLElement, ghostClass: string, showNext: () => void) {
  const ghost = poster.cloneNode(true) as HTMLElement;
  ghost.classList.add(ghostClass);
  ghost.querySelectorAll("[data-behind]").forEach((b) => b.remove());
  ghost.removeAttribute("data-note");
  ghost.inert = true;
  const board = poster.parentElement!;
  showNext();
  board.append(ghost);
  await all([
    ghost.animate(
      [
        { transform: "perspective(1400px) rotateX(0) rotate(-.5deg)" },
        { transform: "perspective(1400px) rotateX(38deg) rotate(1deg)", offset: 0.4 },
        { transform: "perspective(1400px) rotateX(92deg) rotate(2deg)" },
      ],
      { duration: 520, easing: "cubic-bezier(.5,0,.75,.6)", fill: "forwards" },
    ),
  ]);
  ghost.remove();
}
