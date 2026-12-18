import type { SkinTone } from "../../domain/tones";
import { glslPalette, SKIN_GLSL } from "./skin-glsl";

/** Order of the colours inside `uToneMix`. */
export const HOME_TONES: readonly SkinTone[] = ["blue", "lime", "pale", "coral"];

/** A round body that changes colour, place and size, and whose spots can turn into the white page. */
export const HOME_SKIN = /* glsl */ `${SKIN_GLSL}
uniform vec3 uBody;        // centre and radius
uniform vec2 uLightSource; // direction the light comes from
uniform vec4 uToneMix;     // how much of each colour: ${HOME_TONES.join(", ")}
uniform float uPaper;      // 0 skin, 1 white page

Palette mixedPalette() {
  Palette a = ${glslPalette(HOME_TONES[0])};
  Palette b = ${glslPalette(HOME_TONES[1])};
  Palette c = ${glslPalette(HOME_TONES[2])};
  Palette d = ${glslPalette(HOME_TONES[3])};
  return Palette(
    uToneMix.x * a.dark + uToneMix.y * b.dark + uToneMix.z * c.dark + uToneMix.w * d.dark,
    uToneMix.x * a.base + uToneMix.y * b.base + uToneMix.z * c.base + uToneMix.w * d.base,
    uToneMix.x * a.light + uToneMix.y * b.light + uToneMix.z * c.light + uToneMix.w * d.light
  );
}

/* How much of a point is already white page: it starts inside the spots and grows out of them. */
float paperAmount(float bigSpots, float smallSpots) {
  if (uPaper < .001) return 0.;
  float softEdge = 2.7 * uZoom / screenUnit();
  float spots = min(bigSpots, smallSpots + .02 + (1. - uPaper) * .1 + uPaper * .22);
  float reach = uPaper * uPaper * .66 - .56 * (1. - smoothstep(.02, .4, uPaper));
  return max(smoothstep(softEdge, -softEdge, spots - reach), smoothstep(.9, 1., uPaper));
}

void main() {
  if (uPaper > .998) { gl_FragColor = vec4(PAPER, 1.); return; }

  vec2 point = screenPoint();
  Hand hand = handAt(point);
  vec2 fromCentre = (point - uBody.xy) * vec2(1., 1.12) / uBody.z;
  float radius = length(fromCentre);
  float edge = smoothstep(1.02, .86, radius) * uLight;
  float visible = max(edge, min(1., hand.strength * 1.5));
  /* most of the screen is plain night: leave before any of the costly work */
  if (uPaper < .001 && visible < .004) { gl_FragColor = vec4(NIGHT + dither(), 1.); return; }

  vec2 p = skinPoint(point, hand);
  vec2 bent = bend(p);
  float bigSpots = spotLayer(bent * 2.7, .8 * uSpotSize, uPaper);
  float smallSpots = spotLayer(bent * 6.5 + 4., .62 * uSpotSize, uPaper) / 2.4;
  float spot = min(bigSpots, smallSpots + .02);
  float paper = paperAmount(bigSpots, smallSpots);
  if (paper > .999) { gl_FragColor = vec4(PAPER, 1.); return; }
  if (visible < .004) { gl_FragColor = vec4(mix(NIGHT, PAPER, paper) + dither(), 1.); return; }

  vec2 bump = bumpAt(p, spot);
  float k = min(radius, 1.);
  vec3 body = normalize(vec3(fromCentre / 1.06, sqrt(1. - k * k) + .12));
  vec3 normal = normalize(body - vec3(bump, 0.));
  vec3 light = normalize(vec3(uLightSource, .42));
  float diffuse = max(dot(normal, light), 0.) * smoothstep(1.02, .95, radius);
  float shine = shineOf(normal, light) * edge;
  float amount = lightAmount(diffuse, edge, bump, hand);

  vec3 skin = spottedSkin(mixedPalette(), amount, shine, spot);
  vec3 colour = mix(NIGHT, skin, visible * smoothstep(0., .16, amount));
  gl_FragColor = vec4(mix(colour, PAPER, paper) + dither(), 1.);
}
`;
