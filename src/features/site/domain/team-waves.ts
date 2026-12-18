/**
 * The edge of the three waves that rise over /equipos-ia. The shader paints the waves and the page clips its text
 * with the same edge, so both read these constants: change one and the other follows.
 */

export interface WaveComponent {
  amplitude: number;
  /** Radians per shader unit across the screen. */
  frequency: number;
  /** Radians per second; the sign is the direction it travels. */
  speed: number;
  /** Each wave starts this far along, so the three never move together. */
  phasePerWave: number;
}

export const WAVE_COMPONENTS: readonly WaveComponent[] = [
  { amplitude: 0.042, frequency: 4.3, speed: 0.8, phasePerWave: 2.1 },
  { amplitude: 0.022, frequency: 9.7, speed: -1.1, phasePerWave: 1.3 },
  { amplitude: 0.011, frequency: 17, speed: 1.6, phasePerWave: 1 },
];

/** How far a crest lies above or below the level of its wave, at a point across the screen. */
export function waveEdge(x: number, waveIndex: number, seconds: number): number {
  return WAVE_COMPONENTS.reduce(
    (total, { amplitude, frequency, speed, phasePerWave }) =>
      total + amplitude * Math.sin(frequency * x + seconds * speed + waveIndex * phasePerWave),
    0,
  );
}

export interface CrestPoint {
  x: number;
  y: number;
}

export const CREST_SEGMENTS = 32;

/** The crest of one wave from the left of the screen to the right, in shader units. */
export function crestPoints(waveIndex: number, level: number, seconds: number, halfWidth: number): CrestPoint[] {
  return Array.from({ length: CREST_SEGMENTS + 1 }, (_, i) => {
    const x = -halfWidth + (i / CREST_SEGMENTS) * 2 * halfWidth;
    return { x, y: level + waveEdge(x, waveIndex, seconds) };
  });
}
