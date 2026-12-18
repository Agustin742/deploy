import { SKIN_PALETTES, type SkinTone } from "../../domain/tones";
import { SKIN_GLSL } from "./skin-glsl";
import { createFullScreenProgram } from "./webgl-program";

const MAX_PIXEL_RATIO = 1.5;

/**
 * The whole screen covered with skin. The alpha keeps the distance to the edge of a spot, spread so that every
 * moment of the movement uncovers about the same.
 */
const CURTAIN_SKIN = /* glsl */ `${SKIN_GLSL}
uniform vec3 uDark;
uniform vec3 uBase;
uniform vec3 uBright;

void main() {
  vec2 point = screenPoint();
  vec2 p = skinPoint(point, Hand(vec2(0.), 0.));
  float spot = spotDistance(p, uSpotSize);
  vec2 bump = bumpAt(p, spot);

  vec2 fromCentre = (point - vec2(0., -.2)) / 1.7;
  float k = min(length(fromCentre), 1.);
  vec3 body = normalize(vec3(fromCentre / 1.06, sqrt(1. - k * k) + .12));
  vec3 normal = normalize(body - vec3(bump, 0.));
  vec3 light = normalize(vec3(.35, .95, .42));
  float diffuse = max(dot(normal, light), 0.);
  float amount = lightAmount(diffuse, 1., bump, Hand(vec2(0.), 0.));

  vec3 skin = spottedSkin(Palette(uDark, uBase, uBright), amount, shineOf(normal, light), spot);
  vec3 colour = mix(NIGHT, skin, smoothstep(0., .16, amount));
  gl_FragColor = vec4(colour, clamp(.5 + .5 * spot / (abs(spot) + .07), 0., 1.));
}
`;

/** Shows the painted skin only where the spots have already grown. */
const CURTAIN_REVEAL = /* glsl */ `
precision highp float;
uniform sampler2D uSkin;
uniform vec2 uResolution;
uniform vec2 uOrigin;    // where the movement starts, 0 to 1 from the bottom left corner
uniform float uProgress;
uniform float uOpening;  // 1 the spots open, 0 the spots cover

void main() {
  vec2 place = gl_FragCoord.xy / uResolution;
  vec2 shape = vec2(uResolution.x / uResolution.y, 1.);
  vec4 skin = texture2D(uSkin, place);
  float fromOrigin = length((place - uOrigin) * shape) / length(shape);
  float reached = mix(.06, 1.36, uProgress) - fromOrigin * .43;
  float covered = smoothstep(-.014, .014, reached - skin.a);
  if (uProgress <= 0.) covered = 0.;
  if (uProgress >= 1.) covered = 1.;
  float alpha = mix(covered, 1. - covered, uOpening);
  gl_FragColor = vec4(skin.rgb * alpha, alpha);
}
`;

export interface CurtainFrame {
  /** 0 to 1. */
  progress: number;
  origin: readonly [number, number];
  opening: boolean;
}

export interface SkinCurtain {
  /** Paints the skin once. Each frame only compares it with a threshold, so it costs almost nothing. */
  prepare(tone: SkinTone): void;
  draw(frame: CurtainFrame): void;
}

/** `null` without WebGL: pages then change with no movement. */
export function createSkinCurtain(canvas: HTMLCanvasElement): SkinCurtain | null {
  const gl = canvas.getContext("webgl", { antialias: false });
  const skin = gl && createFullScreenProgram(gl, CURTAIN_SKIN);
  const reveal = gl && createFullScreenProgram(gl, CURTAIN_REVEAL);
  if (!gl || !skin || !reveal) return null;

  const texture = gl.createTexture();
  const buffer = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const size = () => [canvas.width, canvas.height] as const;

  return {
    prepare(tone) {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      canvas.width = Math.round(window.innerWidth * ratio);
      canvas.height = Math.round(window.innerHeight * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      const { dark, base, light } = SKIN_PALETTES[tone];
      skin.draw({
        uResolution: size(),
        uPan: [4.3, 5.5],
        uZoom: 1.05,
        uSpotSize: 0.95,
        uSeconds: 0,
        uDark: dark,
        uBase: base,
        uBright: light,
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    draw({ progress, origin, opening }) {
      reveal.draw({ uResolution: size(), uOrigin: origin, uProgress: progress, uOpening: opening ? 1 : 0 });
    },
  };
}
