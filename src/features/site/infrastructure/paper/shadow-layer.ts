const VERTEX = /* glsl */ `#version 300 es
in vec2 aCorner;
uniform vec4 uBox;     // left, bottom, right, top, from 0 to 1
out vec2 vUv;
void main() {
  vUv = mix(uBox.xy, uBox.zw, aCorner);
  gl_Position = vec4(vUv * 2. - 1., 0., 1.);
}`;

const FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uLayer;
out vec4 color;
void main() { color = texture(uLayer, vUv); }`;

/** How many times smaller than the screen. Shadows have no detail to lose, and painting them small is what makes them cheap. */
const SMALLER = 5;

/** Left, bottom, right and top of a piece of the screen, from 0 to 1. */
export type ScreenBox = readonly [number, number, number, number];

export interface ShadowLayer {
  /** What `draw` paints lands on the screen in one go, softened by growing. Leaves its own program, texture and buffer bound. */
  paint(box: ScreenBox, draw: () => void): void;
  dispose(): void;
}

/** A small canvas aside where the shadows are put together. */
export function createShadowLayer(gl: WebGL2RenderingContext, build: (vertex: string, fragment: string, attributes: string[]) => WebGLProgram | null): ShadowLayer | null {
  const program = build(VERTEX, FRAGMENT, ["aCorner"]);
  if (!program) return null;
  const boxAt = gl.getUniformLocation(program, "uBox");
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const texture = gl.createTexture();
  const stencil = gl.createRenderbuffer();
  const target = gl.createFramebuffer();
  let width = 0;
  let height = 0;

  const fit = () => {
    const [w, h] = [Math.ceil(gl.drawingBufferWidth / SMALLER), Math.ceil(gl.drawingBufferHeight / SMALLER)];
    if (w === width && h === height) return;
    [width, height] = [w, h];
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, stencil);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, stencil);
  };

  return {
    paint(box, draw) {
      fit();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      draw();

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.useProgram(program);
      gl.uniform4f(boxAt, ...(box as [number, number, number, number]));
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteRenderbuffer(stencil);
      gl.deleteFramebuffer(target);
      gl.deleteBuffer(corners);
      gl.deleteProgram(program);
    },
  };
}
