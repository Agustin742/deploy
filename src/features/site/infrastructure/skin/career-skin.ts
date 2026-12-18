import { RIM_SHAPE } from "../../domain/career-steps";
import { glslPalette, SKIN_GLSL } from "./skin-glsl";

/** GLSL needs a decimal point in every float, even the whole ones. */
const glslFloat = (value: number): string => (Number.isInteger(value) ? value.toFixed(1) : String(value));

const { twoLobes, threeLobes, driftSpeed, threeLobesDrift } = RIM_SHAPE;

/**
 * A skin full of closed spots, like the CVs nobody answers. Two openings let the blue through: they are the spot that
 * grows and the steps that follow. Their outline is the one the text of each step is cut with (see `rimOutline`).
 */
export const CAREER_SKIN = /* glsl */ `${SKIN_GLSL}
uniform vec4 uBody;       // centre across, centre along, half width and half height of the body of skin
uniform vec4 uOpeningA;   // x, y, radius and dark edge of an opening
uniform vec4 uOpeningB;

const vec3 OPENING = vec3(.1451, .2471, .9647);
/* Two openings this close melt into one */
const float MELT_DISTANCE = .13;
const float MELT_DEPTH = .0325;

/* Distance to the edge of an opening: negative inside. The edge breathes. */
float openingEdge(vec2 point, vec4 opening) {
  vec2 offset = point - opening.xy;
  float angle = atan(offset.y, offset.x);
  float drift = uSeconds * ${glslFloat(driftSpeed)};
  float wobble = 1. + ${glslFloat(twoLobes.amplitude)} * sin(2. * angle + ${glslFloat(twoLobes.phase)} + drift)
    + ${glslFloat(threeLobes.amplitude)} * sin(3. * angle + ${glslFloat(threeLobes.phase)} - drift * ${glslFloat(threeLobesDrift)});
  return length(offset) / wobble - opening.z;
}

/* Keeps the dark spots of the skin away from an opening, more so the wider its edge is. */
float roomAround(float edge, vec4 opening) {
  return .05 - .4 * (1. - clamp((opening.w + .03) / .058, 0., 1.)) - edge * 1.4;
}

void main() {
  vec2 point = screenPoint();
  Hand hand = handAt(point);

  vec2 inBody = (point - uBody.xy) / uBody.zw;
  float radius = length(inBody);
  float edge = smoothstep(1.01, .9, radius) * uLight;
  float visible = max(edge, min(1., hand.strength * 1.4));

  float edgeA = openingEdge(point, uOpeningA);
  float edgeB = openingEdge(point, uOpeningB);
  float melting = max(MELT_DISTANCE - abs(edgeA - edgeB), 0.) / MELT_DISTANCE;
  float smallest = min(uOpeningA.z, uOpeningB.z);
  float hole = min(edgeA, edgeB) - melting * melting * MELT_DEPTH * step(.05, smallest);
  float opened = smoothstep(.003, -.003, hole);
  if (opened > .999) { gl_FragColor = vec4(OPENING, 1.); return; }
  if (visible < .004) { gl_FragColor = vec4(mix(NIGHT + dither(), OPENING, opened), 1.); return; }

  vec2 p = skinPoint(point, hand);
  float spot = max(spotDistance(p, uSpotSize), max(roomAround(edgeA, uOpeningA), roomAround(edgeB, uOpeningB)));
  /* the openings have a dark edge of their own */
  spot = min(spot, min(edgeA - uOpeningA.w, edgeB - uOpeningB.w));
  vec2 bump = bumpAt(p, spot);

  float k = min(radius, 1.);
  vec3 body = vec3(inBody / 1.06, sqrt(1. - k * k) + .12);
  vec3 normal = normalize(normalize(body) - vec3(bump, 0.));
  vec3 light = normalize(vec3(-.45, .8, .5));
  float diffuse = max(dot(normal, light), 0.) * smoothstep(1.01, .93, radius);
  float shine = shineOf(normal, light) * edge;
  float amount = lightAmount(diffuse, edge, bump, hand);

  Palette palette = ${glslPalette("blue")};
  vec3 colour = mix(NIGHT, spottedSkin(palette, amount, shine, spot), visible * smoothstep(0., .16, amount));
  gl_FragColor = vec4(mix(colour + dither(), OPENING, opened), 1.);
}
`;
