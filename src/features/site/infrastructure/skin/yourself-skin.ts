import { EDGE_WAVES, type EdgeWave } from "../../domain/skin-roll";
import { glslPalette, SKIN_GLSL } from "./skin-glsl";

const glslFloat = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(value));

const waveTerm = ({ amplitude, frequency, drift, phase }: EdgeWave) =>
  `${glslFloat(amplitude)} * sin(${glslFloat(frequency)} * y + uSeconds * (${glslFloat(drift)}) + ${glslFloat(phase)})`;

/** The same wavy edge the page draws around the words, written from the same constants. */
const EDGE_WAVE_GLSL = `float edgeWave(float y) {
  return ${EDGE_WAVES.map(waveTerm).join("\n    + ")};
}`;

/**
 * A frog changing its skin: the old grey skin comes off the body, and rolls of new skin cross the screen from
 * right to left, each one uncovering the next thought.
 */
export const YOURSELF_SKIN = /* glsl */ `${SKIN_GLSL}
uniform vec4 uBody;       // centre and half size of the body
uniform vec3 uRoll;       // edge of the roll that crosses, its width, 1 when it uncovers night instead of coral
uniform float uShed;      // how far the old skin has come off
uniform float uBodyOn;    // 1 while the body is on screen, so the hand follows the pointer

const vec3 CORAL = vec3(1., .455, .282);

${EDGE_WAVE_GLSL}

/* Flat colour that darkens towards an edge. */
vec3 shaded(vec3 colour, float distanceToEdge) {
  return colour * (1. - .5 * exp(-distanceToEdge * 16.));
}

Palette mixPalette(Palette from, Palette to, float amount) {
  return Palette(mix(from.dark, to.dark, amount), mix(from.base, to.base, amount), mix(from.light, to.light, amount));
}

/* Grey and dry: the skin that is coming off. */
Palette oldSkin() {
  return Palette(vec3(.035, .035, .045), vec3(.23, .225, .25), vec3(.47, .46, .48));
}

void main() {
  vec2 point = screenPoint();
  float rollWidth = uRoll.y;
  float edgeDistance = point.x - uRoll.x - edgeWave(point.y);
  bool nightAhead = uRoll.z > .5;
  vec3 ahead = nightAhead ? NIGHT : CORAL;
  vec3 behind = nightAhead ? CORAL : NIGHT;

  if (edgeDistance > 0.) {
    gl_FragColor = vec4(shaded(ahead, edgeDistance) + dither(), 1.);
    return;
  }
  float behindDistance = -(edgeDistance + rollWidth);
  bool inRoll = edgeDistance > -rollWidth;
  if (!inRoll && uLight < .001) {
    gl_FragColor = vec4(shaded(behind, behindDistance) + dither(), 1.);
    return;
  }

  Hand hand = handAt(point);
  hand.strength *= uBodyOn;
  vec2 q = (point - uBody.xy) / uBody.zw;
  float radius = length(q);
  float edge = smoothstep(1.01, .9, radius) * min(uLight, 1.);
  float visible = max(edge, min(1., hand.strength * 1.4));
  if (!inRoll && visible < .004) {
    gl_FragColor = vec4(shaded(NIGHT, behindDistance) + dither(), 1.);
    return;
  }

  vec2 p = skinPoint(point, hand);
  /* the roll turns as it goes: its skin travels with it */
  float turn = 0.;
  if (inRoll) {
    turn = clamp((edgeDistance + rollWidth * .5) / (rollWidth * .5), -1., 1.);
    p = vec2(asin(turn) * rollWidth * .5 - uRoll.x * .55, point.y) * uZoom + uPan;
  }
  float spot = spotDistance(p, uSpotSize);
  vec2 bump = bumpAt(p, spot);

  float k = min(radius, 1.);
  vec3 normal = normalize(normalize(vec3(q / 1.06, sqrt(1. - k * k) + .12)) - vec3(bump, 0.));
  vec3 light = normalize(vec3(-.45, .8, .5));
  float diffuse = max(dot(normal, light), 0.) * smoothstep(1.01, .93, radius);
  float shine = shineOf(normal, light) * edge;
  float amount = lightAmount(diffuse, edge, bump, hand);
  float presence = visible;
  if (inRoll) {
    normal = normalize(vec3(turn, 0., sqrt(1. - turn * turn) + .1) - vec3(bump, 0.));
    light = normalize(vec3(-.35, .55, .75));
    amount = max(dot(normal, light), 0.);
    shine = shineOf(normal, light);
    presence = 1.;
  }

  Palette palette = ${glslPalette("coral")};
  float rim = 0.;
  if (!inRoll) {
    /* the old skin is still on to the left of a torn edge */
    float tear = point.x * .82 + point.y * .35 - uShed + .16 * (layeredNoise(point * 3.1 + 4.) - .5) + .05 * (layeredNoise(point * 11.) - .5);
    float old = smoothstep(.004, -.004, tear);
    palette = mixPalette(palette, oldSkin(), old);
    rim = old * smoothstep(-.035, 0., tear);
    amount *= 1. - .75 * (1. - old) * exp(-max(tear, 0.) * 22.);
  }

  /* spots fade out at the torn rim */
  vec3 skin = mix(litSkin(palette, amount, shine), spottedSkin(palette, amount, shine, spot), 1. - rim * .8) + rim * amount * .34;
  vec3 colour = mix(NIGHT, skin, presence * smoothstep(0., .16, amount));
  if (!inRoll) colour *= 1. - .6 * exp((edgeDistance + rollWidth) * 16.);
  gl_FragColor = vec4(colour + dither(), 1.);
}
`;
