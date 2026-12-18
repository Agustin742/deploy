import { WAVE_COMPONENTS } from "../../domain/team-waves";
import { glslPalette, SKIN_GLSL } from "./skin-glsl";

const glslNumber = (value: number) => (Number.isInteger(value) ? `${value}.` : String(value));

/** The same edge `waveEdge` computes in the page, written from the same constants. */
const waveEdgeGlsl = (): string => {
  const ripples = WAVE_COMPONENTS.map(
    ({ amplitude, frequency, speed, phasePerWave }) =>
      `${glslNumber(amplitude)} * sin(${glslNumber(frequency)} * x + uSeconds * (${glslNumber(speed)}) + waveIndex * ${glslNumber(phasePerWave)})`,
  );
  return `float waveEdge(float x, float waveIndex) {
  return ${ripples.join("\n    + ")};
}`;
};

/**
 * Three waves of skin rise from below, one after the other: two of skin, then the paper. Above them, a round
 * body of skin that the first scroll leaves behind. On phones the body is smaller and sits lower.
 */
export const TEAM_SKIN = /* glsl */ `${SKIN_GLSL}
uniform vec4 uBody;   // centre across, centre along, half width and half height of the body
uniform vec3 uWaves;  // height of the three waves

${waveEdgeGlsl()}

/* What is just above a crest lies in its shadow. */
float shadowAbove(float height, float crest) {
  return 1. - .55 * exp(-(height - crest) * 13.);
}

/* One piece of skin: where it is lit, where the spots are, and how the light plays on it. */
vec3 shadedSkin(vec2 skinAt, Hand hand, vec3 surface, float edge, float shade, float visible) {
  float spot = spotDistance(skinAt, uSpotSize);
  vec2 bump = bumpAt(skinAt, spot);
  vec3 normal = normalize(surface - vec3(bump, 0.));
  vec3 light = normalize(vec3(-.45, .8, .5));
  float diffuse = max(dot(normal, light), 0.) * shade;
  float shine = shineOf(normal, light) * edge;
  float amount = lightAmount(diffuse, edge, bump, hand);

  Palette palette = ${glslPalette("pale")};
  return mix(NIGHT, spottedSkin(palette, amount, shine, spot), visible * smoothstep(0., .16, amount));
}

/* Each wave has its own piece of the endless skin, drifting at its own speed. */
vec3 waveSkin(vec2 point, Hand hand, float height, float crest, vec2 shift, float drift) {
  float lip = exp((height - crest) * 26.);
  vec2 skinAt = skinPoint(point, hand) + shift + vec2(uSeconds * (drift - .006), 0.);
  return shadedSkin(skinAt, hand, normalize(vec3(0., 1.3 * lip, 1.)), 1., 1., 1.) + lip * .07;
}

void main() {
  vec2 point = screenPoint();
  Hand hand = handAt(point);

  float paperCrest = uWaves.z + waveEdge(point.x, 2.);
  float secondCrest = uWaves.y + waveEdge(point.x, 1.);
  float firstCrest = uWaves.x + waveEdge(point.x, 0.);

  if (point.y < paperCrest) {
    vec3 paper = PAPER * (1. - .06 * exp((point.y - paperCrest) * 40.));
    gl_FragColor = vec4(paper + dither(), 1.);
    return;
  }

  float shadow = shadowAbove(point.y, paperCrest);
  vec3 colour;

  if (point.y < firstCrest) {
    bool inSecond = point.y < secondCrest;
    if (inSecond) {
      colour = waveSkin(point, hand, point.y, secondCrest, vec2(1.7, -.6), .016);
    } else {
      shadow *= shadowAbove(point.y, secondCrest);
      colour = waveSkin(point, hand, point.y, firstCrest, vec2(-.9, .8), .01);
    }
  } else {
    shadow *= shadowAbove(point.y, secondCrest) * shadowAbove(point.y, firstCrest);
    vec2 q = (point - uBody.xy) / uBody.zw;
    float radius = length(q);
    float edge = smoothstep(1.01, .9, radius) * uLight;
    float visible = max(edge, min(1., hand.strength * 1.4));
    if (visible < .004) {
      gl_FragColor = vec4(NIGHT * shadow + dither(), 1.);
      return;
    }
    float k = min(radius, 1.);
    vec3 surface = normalize(vec3(q / 1.06, sqrt(1. - k * k) + .12));
    colour = shadedSkin(skinPoint(point, hand), hand, surface, edge, smoothstep(1.01, .93, radius), visible);
  }

  gl_FragColor = vec4(colour * shadow + dither(), 1.);
}
`;
