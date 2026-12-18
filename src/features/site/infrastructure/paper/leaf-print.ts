import type { LeafKind } from "../../domain/paper/leaf-kinds";
import { SHEET_HEIGHT } from "../../domain/paper/sheet";

/** What is printed on a leaf. */
export interface LeafContent {
  day: string;
  month: string;
  weekday: string;
  image: HTMLImageElement | null;
}

const WIDTH = 1000;
const HEIGHT = Math.round(WIDTH * SHEET_HEIGHT);
const INK = "#10121f";
const BLUE = "#253ff6";
const LIME = "#dcf166";
const CORAL = "#ff7448";

/** Back of the paper of each kind, in 0..1 RGB. */
export const PAPER_BACKS: Record<LeafKind, readonly [number, number, number]> = {
  classic: [0.93, 0.91, 0.85],
  airmail: [0.95, 0.96, 0.98],
  squared: [0.16, 0.18, 0.28],
  frog: [0.42, 0.52, 0.98],
};

interface Pen {
  g: CanvasRenderingContext2D;
  sans: string;
  serif: string;
}

interface TextLook {
  size: number;
  color: string;
  align?: CanvasTextAlign;
  weight?: number;
  family?: "sans" | "serif";
  /** In hundredths of the size, like `letter-spacing` in em. */
  tight?: number;
}

function write({ g, sans, serif }: Pen, text: string, x: number, y: number, look: TextLook): void {
  const { size, color, align = "left", weight = 500, family = "sans", tight = -0.05 } = look;
  g.font = `${weight} ${size}px ${family === "sans" ? sans : serif}`;
  g.letterSpacing = `${tight * size}px`;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/** Fills the box with the picture, cutting what is left over. */
function paste(g: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const [sw, sh] = [w / scale, h / scale];
  g.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

function tilted(g: CanvasRenderingContext2D, x: number, y: number, degrees: number, draw: () => void): void {
  g.save();
  g.translate(x, y);
  g.rotate((degrees * Math.PI) / 180);
  draw();
  g.restore();
}

function speckle(g: CanvasRenderingContext2D, strength: number): void {
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = i % 2 ? `rgba(255,255,255,${strength})` : `rgba(0,0,0,${strength})`;
    g.fillRect(Math.random() * WIDTH, Math.random() * HEIGHT, 1 + Math.random() * 5, 1.4);
  }
}

/** The wall calendar of always: the month on a band and the number in the middle. */
function classic(pen: Pen, { day, month, weekday, image }: LeafContent): void {
  const { g } = pen;
  g.fillStyle = "#f7f2e6";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  speckle(g, 0.022);
  g.fillStyle = CORAL;
  g.fillRect(0, 0, WIDTH, 220);
  write(pen, month, WIDTH / 2, 178, { size: 118, color: INK, align: "center" });
  const size = image ? 560 : 760;
  write(pen, day, WIDTH / 2 - size * 0.03, image ? 655 : 860, { size, color: INK, align: "center", tight: -0.07 });
  write(pen, weekday, WIDTH / 2, image ? 752 : 1060, { size: 74, color: INK, align: "center", family: "serif", weight: 400, tight: -0.02 });
  if (image) paste(g, image, 56, 800, WIDTH - 112, HEIGHT - 856);
}

/** A letter: striped edge, the picture as a stamp and the date as a postmark. */
function airmail(pen: Pen, { day, month, weekday, image }: LeafContent): void {
  const { g } = pen;
  g.fillStyle = "#fbfcff";
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.save();
  g.beginPath();
  g.rect(0, 0, WIDTH, HEIGHT);
  g.rect(46, 46, WIDTH - 92, HEIGHT - 92);
  g.clip("evenodd");
  for (let i = -20; i < 40; i++) {
    g.fillStyle = i % 2 ? CORAL : BLUE;
    g.beginPath();
    g.moveTo(i * 116, HEIGHT);
    g.lineTo(i * 116 + 58, HEIGHT);
    g.lineTo(i * 116 + 58 + HEIGHT, 0);
    g.lineTo(i * 116 + HEIGHT, 0);
    g.fill();
  }
  g.restore();

  if (image) {
    tilted(g, 560, 420, 4, () => {
      const [w, h] = [700, 440];
      g.shadowColor = "rgba(16,18,31,.28)";
      g.shadowBlur = 26;
      g.shadowOffsetY = 10;
      g.fillStyle = "#fff";
      g.fillRect(-w / 2, -h / 2, w, h);
      g.shadowColor = "transparent";
      g.fillStyle = "#fbfcff";
      // Teeth of the stamp
      for (let x = -w / 2; x <= w / 2; x += 28) for (const y of [-h / 2, h / 2]) g.fill(circle(x, y, 9));
      for (let y = -h / 2; y <= h / 2; y += 27.5) for (const x of [-w / 2, w / 2]) g.fill(circle(x, y, 9));
      paste(g, image, -w / 2 + 30, -h / 2 + 30, w - 60, h - 60);
    });
  }
  // Postmark
  tilted(g, 235, image ? 660 : 330, -14, () => {
    g.strokeStyle = BLUE;
    g.lineWidth = 7;
    g.globalAlpha = 0.85;
    g.stroke(circle(0, 0, 128));
    g.stroke(circle(0, 0, 104));
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      for (let x = 132; x < 470; x += 6) g.lineTo(x, -54 + i * 36 + Math.sin(x / 22) * 9);
      g.stroke();
    }
    write(pen, weekday, 0, 14, { size: weekday.length > 7 ? 42 : 50, color: BLUE, align: "center", weight: 600, tight: -0.02 });
  });
  write(pen, day, 70, HEIGHT - 100, { size: 560, color: BLUE, tight: -0.08 });
  write(pen, month, WIDTH - 96, HEIGHT - 108, { size: month.length > 7 ? 84 : 104, color: BLUE, align: "right" });
}

const circle = (x: number, y: number, radius: number): Path2D => {
  const path = new Path2D();
  path.arc(x, y, radius, 0, Math.PI * 2);
  return path;
};

/** A page of squared paper written in chalk, with the picture stuck on with tape. */
function squared(pen: Pen, { day, month, weekday, image }: LeafContent): void {
  const { g } = pen;
  g.fillStyle = INK;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.strokeStyle = "rgba(150,165,255,.2)";
  g.lineWidth = 2;
  for (let x = 0; x <= WIDTH; x += 50) g.strokeRect(x, -5, 50, HEIGHT + 10);
  for (let y = 20; y <= HEIGHT; y += 50) g.strokeRect(-5, y, WIDTH + 10, 50);
  write(pen, day, -30, image ? 705 : 900, { size: image ? 820 : 900, color: LIME, tight: -0.09 });
  tilted(g, 880, 150, 90, () => write(pen, month, 0, 0, { size: 128, color: "#fff" }));
  write(pen, weekday, 60, HEIGHT - 60, { size: 92, color: "#fff", family: "serif", weight: 400, tight: -0.02 });
  if (!image) return;
  tilted(g, 560, 925, -5, () => {
    g.fillStyle = "#fff";
    g.fillRect(-380, -220, 760, 440);
    paste(g, image, -362, -202, 724, 404);
    g.fillStyle = "rgba(220,241,102,.82)";
    tilted(g, -350, -205, -42, () => g.fillRect(-85, -26, 170, 52));
    tilted(g, 350, -205, 42, () => g.fillRect(-85, -26, 170, 52));
  });
}

/** The skin of the frog, drawn flat. */
function frog(pen: Pen, { day, month, weekday, image }: LeafContent): void {
  const { g } = pen;
  g.fillStyle = BLUE;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.fillStyle = LIME;
  for (const [x, y, rx, ry, turn] of [[905, 175, 120, 92, 0.5], [735, 95, 44, 36, 0], [965, 395, 56, 74, 0.2], [60, 1240, 150, 110, -0.4], [265, 1285, 52, 40, 0], [30, 1020, 60, 44, 0.6]]) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    g.fill();
  }
  write(pen, month, 64, 195, { size: 118, color: "#fff" });
  write(pen, day, 34, image ? 690 : 830, { size: image ? 620 : 820, color: "#fff", tight: -0.08 });
  write(pen, weekday, WIDTH - 60, HEIGHT - 62, { size: 84, color: "#fff", align: "right", family: "serif", weight: 400, tight: -0.02 });
  if (!image) return;
  g.save();
  g.beginPath();
  g.roundRect(130, 745, WIDTH - 130, 430, [215, 0, 0, 215]);
  g.clip();
  paste(g, image, 130, 745, WIDTH - 130, 430);
  g.restore();
}

const PRINTS: Record<LeafKind, (pen: Pen, content: LeafContent) => void> = { classic, airmail, squared, frog };

function blank(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  return g ? [canvas, g] : null;
}

export function printLeaf(kind: LeafKind, content: LeafContent, fonts: { sans: string; serif: string }): HTMLCanvasElement | null {
  const made = blank(WIDTH, HEIGHT);
  if (!made) return null;
  const [canvas, g] = made;
  PRINTS[kind]({ g, ...fonts }, content);
  return canvas;
}

/** The metal bar that holds the leaves, with the nail it hangs from. Same shape as a sheet, mostly see-through. */
export function printBinding(): HTMLCanvasElement | null {
  const made = blank(WIDTH, HEIGHT);
  if (!made) return null;
  const [canvas, g] = made;
  const metal = g.createLinearGradient(0, 130, 0, 222);
  metal.addColorStop(0, "#5b6078");
  metal.addColorStop(0.25, "#2a2d3e");
  metal.addColorStop(1, "#10121f");
  g.strokeStyle = "#2a2d3e";
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(330, 140);
  g.lineTo(500, 34);
  g.lineTo(670, 140);
  g.stroke();
  g.fillStyle = "#10121f";
  g.fill(circle(500, 30, 20));
  g.fillStyle = "#8d93ad";
  g.fill(circle(495, 25, 8));
  g.fillStyle = metal;
  g.beginPath();
  g.roundRect(4, 130, WIDTH - 8, 92, 20);
  g.fill();
  for (const x of [120, 880]) {
    g.fillStyle = "#8d93ad";
    g.fill(circle(x, 176, 15));
    g.fillStyle = "#10121f";
    g.fillRect(x - 11, 174, 22, 4);
  }
  return canvas;
}
