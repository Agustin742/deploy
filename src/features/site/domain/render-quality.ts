const LATE_FRAME_MS = 22;
const FRAMES_PER_CHECK = 24;
const LATE_FRAMES_ALLOWED = 4;
const REDUCTION = 0.82;

/** Lowers the resolution of the skin when the device cannot keep up. It never raises it again, to avoid flicker. */
export class RenderQuality {
  scale = 1;
  private late = 0;
  private frames = 0;

  constructor(private readonly minimum = 0.5) {}

  /** Returns true when the scale changed. */
  report(frameMs: number): boolean {
    if (frameMs > LATE_FRAME_MS) this.late++;
    if (++this.frames < FRAMES_PER_CHECK) return false;
    const tooSlow = this.late > LATE_FRAMES_ALLOWED && this.scale > this.minimum;
    if (tooSlow) this.scale = Math.max(this.minimum, this.scale * REDUCTION);
    this.late = 0;
    this.frames = 0;
    return tooSlow;
  }
}
