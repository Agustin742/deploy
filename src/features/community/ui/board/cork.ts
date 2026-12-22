let tile: string | null = null;

const SIZE = 460;

/** Seamless cork: grains of many browns with dark gaps, drawn once and used as a tile. '' where there is no canvas. */
export function corkTile(): string {
  if (tile !== null) return tile;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  let g: CanvasRenderingContext2D | null = null;
  try {
    g = canvas.getContext("2d");
  } catch {
    // jsdom: the plain colour of the board stays.
  }
  if (!g) return (tile = "");
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#b98f62";
  g.fillRect(0, 0, SIZE, SIZE);
  const grain = (n: number, min: number, max: number, tones: string[], alpha: number) => {
    for (let i = 0; i < n; i++) {
      const [x, y, d, turn] = [random() * SIZE, random() * SIZE, min + random() * (max - min), random() * 6.3];
      const corners = 5 + Math.floor(random() * 4);
      const points = Array.from({ length: corners }, (_, j) => {
        const angle = turn + (j / corners) * 6.283;
        const reach = d * (0.55 + random() * 0.6);
        return [Math.cos(angle) * reach, Math.sin(angle) * reach * 0.8] as const;
      });
      g.fillStyle = tones[Math.floor(random() * tones.length)]!;
      g.globalAlpha = alpha * (0.5 + random() * 0.5);
      // Drawn again past every edge, so the tile has no seam.
      for (const ox of [-SIZE, 0, SIZE]) {
        for (const oy of [-SIZE, 0, SIZE]) {
          if (x + ox < -max || x + ox > SIZE + max || y + oy < -max || y + oy > SIZE + max) continue;
          g.beginPath();
          points.forEach(([px, py], j) => (j ? g.lineTo(x + ox + px, y + oy + py) : g.moveTo(x + ox + px, y + oy + py)));
          g.fill();
        }
      }
    }
  };
  grain(2600, 3, 9, ["#c9a274", "#c39a6b", "#b58958", "#d0ab80", "#bd9365"], 0.75);
  grain(1500, 1, 3.4, ["#a87c4c", "#dcbb92", "#9d7143", "#cfa97c"], 0.7);
  grain(420, 0.8, 3, ["#6b4522", "#7d5530", "#5b3818"], 0.62);
  return (tile = `url(${canvas.toDataURL("image/webp", 0.9)})`);
}
