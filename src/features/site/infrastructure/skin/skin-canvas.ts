import { RenderQuality } from "../../domain/render-quality";
import { createFullScreenProgram, type Uniforms } from "./webgl-program";

const MAX_PIXEL_RATIO = 2;

/** Part of the canvas to paint, in CSS pixels from the top left corner. */
export interface PaintArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SkinCanvas {
  fitToWindow(): void;
  /** `frameMs` is how long the last frame took: a slow device gets fewer pixels. */
  paint(uniforms: Uniforms, frameMs: number, area?: PaintArea): void;
  clear(): void;
  dispose(): void;
}

/** Live skin behind a page. `null` without WebGL: the page then shows its plain dark background. */
export function createSkinCanvas(canvas: HTMLCanvasElement, fragment: string): SkinCanvas | null {
  const gl = canvas.getContext("webgl", { antialias: false });
  const program = gl && createFullScreenProgram(gl, fragment);
  if (!gl || !program) return null;

  const quality = new RenderQuality();
  let painted = false;

  const fitToWindow = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO) * quality.scale;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  };

  const limitTo = (area: PaintArea | undefined) => {
    if (!area) return gl.disable(gl.SCISSOR_TEST);
    const scaleX = canvas.width / window.innerWidth;
    const scaleY = canvas.height / window.innerHeight;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(
      Math.floor(area.left * scaleX),
      Math.floor((window.innerHeight - area.bottom) * scaleY),
      Math.max(0, Math.ceil((area.right - area.left) * scaleX)),
      Math.max(0, Math.ceil((area.bottom - area.top) * scaleY)),
    );
  };

  return {
    fitToWindow,
    paint(uniforms, frameMs, area) {
      // The first frame after a pause is always late, so it says nothing about the device.
      if (painted && quality.report(frameMs)) fitToWindow();
      limitTo(area);
      program.draw({ ...uniforms, uResolution: [canvas.width, canvas.height] });
      painted = true;
    },
    clear() {
      if (!painted) return;
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      painted = false;
    },
    dispose: () => program.dispose(),
  };
}
