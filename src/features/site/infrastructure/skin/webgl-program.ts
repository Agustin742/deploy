export type UniformValue = number | readonly number[];
export type Uniforms = Record<string, UniformValue>;

const FULL_SCREEN_VERTEX = "attribute vec2 aPosition; void main() { gl_Position = vec4(aPosition, 0., 1.); }";
/** One triangle bigger than the screen covers it without the seam two triangles leave. */
const FULL_SCREEN_TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3]);
const POSITION = 0;

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  if (!gl.isContextLost()) console.error(gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
}

export interface FullScreenProgram {
  draw(uniforms: Uniforms): void;
  dispose(): void;
}

/** A fragment shader that paints the whole canvas. `null` when the device cannot run it. */
export function createFullScreenProgram(gl: WebGLRenderingContext, fragment: string): FullScreenProgram | null {
  const vertexShader = compile(gl, gl.VERTEX_SHADER, FULL_SCREEN_VERTEX);
  const fragmentShader = compile(gl, gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  if (!vertexShader || !fragmentShader || !program) return null;

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.bindAttribLocation(program, POSITION, "aPosition");
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);

  const triangle = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, FULL_SCREEN_TRIANGLE, gl.STATIC_DRAW);

  const locations = new Map<string, WebGLUniformLocation | null>();
  const locationOf = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };

  const setUniform = (name: string, value: UniformValue) => {
    const location = locationOf(name);
    if (typeof value === "number") gl.uniform1f(location, value);
    else if (value.length === 2) gl.uniform2fv(location, value);
    else if (value.length === 3) gl.uniform3fv(location, value);
    else gl.uniform4fv(location, value);
  };

  return {
    draw(uniforms) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
      gl.enableVertexAttribArray(POSITION);
      gl.vertexAttribPointer(POSITION, 2, gl.FLOAT, false, 0, 0);
      for (const [name, value] of Object.entries(uniforms)) setUniform(name, value);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteBuffer(triangle);
      gl.deleteProgram(program);
    },
  };
}
