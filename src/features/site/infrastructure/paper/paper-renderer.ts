import { clamp } from "../../domain/motion";
import { SHEET_HEIGHT, type SheetMesh } from "../../domain/paper/sheet";
import { createShadowLayer, type ScreenBox } from "./shadow-layer";
import { PAPER_FRAGMENT, PAPER_VERTEX } from "./paper-shader";

type Rgb = readonly [number, number, number];

export interface PaperView {
  /** Screen, in CSS pixels. */
  width: number;
  height: number;
  /** Centre and width of the sheet, in CSS pixels from the top left. */
  centerX: number;
  centerY: number;
  sheetWidth: number;
}

export interface SheetLook {
  print: WebGLTexture | null;
  /** Colour of the back of the paper, and of the whole sheet without a print. */
  back: Rgb;
  torn?: "sheet" | "stub";
  sway?: number;
  /** 0 to 1. */
  shadow?: number;
}

export interface PaperRenderer {
  print(source: HTMLCanvasElement | HTMLImageElement): WebGLTexture | null;
  forget(print: WebGLTexture): void;
  begin(view: PaperView): void;
  sheet(mesh: SheetMesh, positions: Float32Array, look: SheetLook): void;
  dispose(): void;
}

const MAX_DENSITY = 2;
const SHADOW_SAMPLES = 26;
const TORN = { sheet: 1, stub: 2 };
const VERTEX = 0;
const NORMAL = 1;
const FLAT = 2;

function buildProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string, attributes: string[]): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!program || !shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
  }
  attributes.forEach((name, index) => gl.bindAttribLocation(program, index, name));
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** Smooth normals, adding up those of the triangles around each vertex. */
function writeNormals({ triangles }: SheetMesh, positions: Float32Array, normals: Float32Array): void {
  normals.fill(0);
  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, c] = [triangles[t] * 3, triangles[t + 1] * 3, triangles[t + 2] * 3];
    const [ux, uy, uz] = [positions[b] - positions[a], positions[b + 1] - positions[a + 1], positions[b + 2] - positions[a + 2]];
    const [vx, vy, vz] = [positions[c] - positions[a], positions[c + 1] - positions[a + 1], positions[c + 2] - positions[a + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const v of [a, b, c]) {
      normals[v] += nx;
      normals[v + 1] += ny;
      normals[v + 2] += nz;
    }
  }
}

interface MeshBuffers {
  flat: WebGLBuffer | null;
  triangles: WebGLBuffer | null;
  normals: Float32Array;
}

/** Paints sheets of paper with light and shadow. `null` when the device cannot. */
export function createPaperRenderer(canvas: HTMLCanvasElement): PaperRenderer | null {
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true });
  const program = gl && buildProgram(gl, PAPER_VERTEX, PAPER_FRAGMENT, ["aPosition", "aNormal", "aFlat"]);
  const shadows = gl && createShadowLayer(gl, (...sources) => buildProgram(gl, ...sources));
  if (!gl || !program || !shadows) return null;

  const positionBuffer = gl.createBuffer();
  const normalBuffer = gl.createBuffer();
  const meshes = new Map<SheetMesh, MeshBuffers>();
  const uniform = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!uniform.has(name)) uniform.set(name, gl.getUniformLocation(program, name));
    return uniform.get(name) ?? null;
  };
  const anisotropy = gl.getExtension("EXT_texture_filter_anisotropic");
  const prints = new Set<WebGLTexture>();
  let onScreen: PaperView = { width: 1, height: 1, centerX: 0, centerY: 0, sheetWidth: 1 };

  const buffersOf = (mesh: SheetMesh): MeshBuffers => {
    const known = meshes.get(mesh);
    if (known) return known;
    const buffers = { flat: gl.createBuffer(), triangles: gl.createBuffer(), normals: new Float32Array((mesh.flat.length / 2) * 3) };
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.flat);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.flat, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.triangles);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.triangles, gl.STATIC_DRAW);
    meshes.set(mesh, buffers);
    return buffers;
  };

  const attribute = (index: number, buffer: WebGLBuffer | null, size: number, data?: Float32Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, 0, 0);
  };

  /** The part of the screen a shadow can reach. */
  const shadowBox = (positions: Float32Array): ScreenBox => {
    let [left, bottom, right, top] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.length; i += 3) {
      const height = Math.max(0, positions[i + 2]);
      const spread = 0.05 + height * 0.22;
      left = Math.min(left, positions[i] - spread);
      right = Math.max(right, positions[i] + height * 0.3 + spread);
      top = Math.max(top, positions[i + 1] + spread);
      bottom = Math.min(bottom, positions[i + 1] - height * 0.42 - spread);
    }
    const { width, height, centerX, centerY, sheetWidth } = onScreen;
    const across = (x: number) => clamp((centerX + x * sheetWidth) / width);
    const up = (y: number) => clamp(1 - (centerY - y * sheetWidth) / height);
    // The calendar swings a little.
    return [across(left - 0.08), up(bottom - 0.08), across(right + 0.08), up(top + 0.08)];
  };

  /** Many faint copies, each one painted once per pixel: far from the wall they spread and the shadow gets soft. */
  const paintShadow = (count: number) => {
    gl.enable(gl.STENCIL_TEST);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    for (let i = 0; i < SHADOW_SAMPLES; i++) {
      gl.stencilFunc(gl.NOTEQUAL, i + 1, 255);
      const angle = i * 2.4;
      const distance = Math.sqrt((i + 0.5) / SHADOW_SAMPLES);
      gl.uniform3f(at("uShadow"), 1, Math.cos(angle) * distance, Math.sin(angle) * distance);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    }
    gl.disable(gl.STENCIL_TEST);
  };

  return {
    print(source) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisotropy) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      prints.add(texture);
      return texture;
    },
    forget(print) {
      prints.delete(print);
      gl.deleteTexture(print);
    },
    begin(view) {
      onScreen = view;
      const { width, height, centerX, centerY, sheetWidth } = view;
      const density = Math.min(MAX_DENSITY, window.devicePixelRatio || 1);
      const [w, h] = [Math.round(width * density), Math.round(height * density)];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(at("uScreen"), width, height);
      gl.uniform2f(at("uOrigin"), centerX - width / 2, height / 2 - centerY);
      gl.uniform1f(at("uScale"), sheetWidth);
      gl.uniform1f(at("uSheetHeight"), SHEET_HEIGHT);
    },
    sheet(mesh, positions, { print, back, torn, sway = 0, shadow = 0 }) {
      const buffers = buffersOf(mesh);
      if (!mesh.faceted) writeNormals(mesh, positions, buffers.normals);
      attribute(VERTEX, positionBuffer, 3, positions);
      attribute(NORMAL, normalBuffer, 3, buffers.normals);
      attribute(FLAT, buffers.flat, 2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.triangles);
      gl.bindTexture(gl.TEXTURE_2D, print);
      gl.uniform3f(at("uBack"), ...(back as [number, number, number]));
      gl.uniform1f(at("uPlain"), print ? 0 : 1);
      gl.uniform1f(at("uFaceted"), mesh.faceted ? 1 : 0);
      gl.uniform1f(at("uTorn"), torn ? TORN[torn] : 0);
      gl.uniform1f(at("uSway"), sway);
      if (shadow > 0) {
        gl.uniform1f(at("uShadowStrength"), shadow);
        gl.disable(gl.DEPTH_TEST);
        shadows.paint(shadowBox(positions), () => paintShadow(mesh.triangles.length));
        gl.enable(gl.DEPTH_TEST);
        gl.useProgram(program);
        gl.bindTexture(gl.TEXTURE_2D, print);
        attribute(VERTEX, positionBuffer, 3);
      }
      gl.uniform3f(at("uShadow"), 0, 0, 0);
      gl.drawElements(gl.TRIANGLES, mesh.triangles.length, gl.UNSIGNED_SHORT, 0);
    },
    /** The context stays alive: the same canvas is used again when someone comes back to the page. */
    dispose() {
      for (const { flat, triangles } of meshes.values()) for (const buffer of [flat, triangles]) gl.deleteBuffer(buffer);
      for (const buffer of [positionBuffer, normalBuffer]) gl.deleteBuffer(buffer);
      for (const texture of prints) gl.deleteTexture(texture);
      shadows.dispose();
      gl.deleteProgram(program);
    },
  };
}
