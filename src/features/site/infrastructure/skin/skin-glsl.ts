import { SKIN_PALETTES, type SkinTone } from "../../domain/tones";

/**
 * GLSL shared by every page: how the frog skin looks. Each page adds its own `main`, which decides
 * where there is skin and what shape its body has.
 */
export const SKIN_GLSL = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform vec2 uPan;          // which piece of the endless skin is shown
uniform float uZoom;
uniform float uSpotSize;
uniform float uSeconds;
uniform float uLight;       // 0 dark, 1 fully lit
uniform vec2 uHand;         // pointer position
uniform float uHandStrength;

const vec3 NIGHT = vec3(.012, .016, .047);
const vec3 PAPER = vec3(.9569, .9608, .9686);
const vec3 SPOT_INK = vec3(.006, .008, .022);

struct Palette { vec3 dark; vec3 base; vec3 light; };
struct Hand { vec2 offset; float strength; };

/* ---- Noise ---- */

vec2 random2(vec2 p) {
  vec3 a = fract(p.xyx * vec3(.1031, .1030, .0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.xx + a.yz) * a.zy);
}

float noise(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  float bottom = mix(random2(cell).x, random2(cell + vec2(1, 0)).x, f.x);
  float top = mix(random2(cell + vec2(0, 1)).x, random2(cell + vec2(1, 1)).x, f.x);
  return mix(bottom, top, f.y);
}

float layeredNoise(vec2 p) {
  return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15;
}

/* Noise height (x) and its exact slope (yz): one pass instead of measuring the height three times. */
vec3 noiseWithSlope(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  vec2 s = f * f * (3. - 2. * f), ds = 6. * f * (1. - f);
  float a = random2(cell).x, b = random2(cell + vec2(1, 0)).x, c = random2(cell + vec2(0, 1)).x;
  float k = a - b - c + random2(cell + vec2(1, 1)).x;
  return vec3(a + (b - a) * s.x + (c - a) * s.y + k * s.x * s.y, ds * (vec2(b - a, c - a) + k * s.yx));
}

/* ---- Spots ---- */

/* Distance to the irregular spots of one layer. Near spots join like drops; "merge" makes them join sooner. */
float spotLayer(vec2 p, float size, float merge) {
  vec2 cell = floor(p), f = fract(p);
  float sum = 0., softness = .012 + .04 * merge;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 g = vec2(x, y);
    if (merge < .5 && max(abs(g.x), abs(g.y)) > 1.5) continue;
    vec2 r = random2(cell + g);
    vec2 q = g + .5 + (r - .5) * .62 - f;
    q.x *= .82 + r.x * .4;
    sum += exp(-(length(q) - size * (.16 + .5 * r.y * r.y)) / softness);
  }
  return -softness * log(max(sum, 1e-30));
}

vec2 bend(vec2 p) {
  return p + .16 * (vec2(layeredNoise(p * 2.3), layeredNoise(p * 2.3 + 19.)) - .5);
}

/* Big spots and small ones between them. Negative inside a spot. */
float spotDistance(vec2 p, float size) {
  vec2 bent = bend(p);
  return min(spotLayer(bent * 2.7, .8 * size, 0.), spotLayer(bent * 6.5 + 4., .62 * size, 0.) / 2.4 + .02);
}

/* ---- Relief ---- */

/* Slope of the rounded grains that cover the skin. */
vec2 grainSlope(vec2 p, float sharpness) {
  vec2 cell = floor(p), f = fract(p), pull = vec2(0.);
  float nearest = 1., total = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), q = g + random2(cell + g) - f;
    float d = dot(q, q), weight = exp(-d * sharpness);
    nearest = min(nearest, d);
    pull += q * weight;
    total += weight;
  }
  return exp(-nearest * 3.4) * 6.8 * pull / max(total, 1e-20);
}

vec2 reliefSlope(vec2 p) {
  p += .00175;
  vec3 a = noiseWithSlope(p * 14.), b = noiseWithSlope(p * 14. + 5.);
  p += .02 * vec2(a.x, b.x);
  vec2 slope = grainSlope(p * 46., 14.) * 13.8 + grainSlope(p * 21., 30.) * 5.46 + noiseWithSlope(p * 7.).yz * 6.3;
  return slope + .28 * (slope.x * a.yz + slope.y * b.yz);
}

/* Spots are smoother than the skin around them. */
vec2 bumpAt(vec2 p, float spot) {
  return reliefSlope(p) * .036 * mix(1., .45, smoothstep(.03, -.03, spot));
}

/* ---- Light ---- */

float shineOf(vec3 normal, vec3 light) {
  return pow(max(dot(normal, normalize(light + vec3(0., 0., 1.))), 0.), 26.);
}

/* Light of the body plus the light the hand carries. */
float lightAmount(float diffuse, float edge, vec2 bump, Hand hand) {
  float fromHand = max(dot(normalize(vec3(-bump, 1.)), normalize(vec3(-hand.offset * 3., .5))), 0.) * hand.strength;
  return diffuse * edge * (.25 + .75 * smoothstep(0., .5, diffuse)) + fromHand * .62;
}

vec3 litSkin(Palette palette, float light, float shine) {
  vec3 colour = mix(palette.dark, palette.base, smoothstep(0., .62, light));
  colour = mix(colour, palette.light, smoothstep(.45, .98, light) * .72);
  return colour + mix(palette.light, vec3(1.), .4) * shine * .32;
}

vec3 spottedSkin(Palette palette, float light, float shine, float spot) {
  vec3 ink = SPOT_INK + palette.base * (shine * .22 + light * .05);
  return mix(litSkin(palette, light, shine), ink, smoothstep(.028, -.012, spot));
}

/* ---- Screen ---- */

float screenUnit() { return min(uResolution.y, uResolution.x * 1.15); }

/* Centred coordinates: the short side of the screen goes from -.5 to .5. */
vec2 screenPoint() { return (gl_FragCoord.xy - .5 * uResolution) / screenUnit(); }

Hand handAt(vec2 point) {
  vec2 offset = point - uHand;
  return Hand(offset, exp(-dot(offset, offset) * 16.) * uHandStrength);
}

/* Where to read the skin for a point: pushed aside by the hand and drifting slowly. */
vec2 skinPoint(vec2 point, Hand hand) {
  return (point - hand.offset * hand.strength * .2) * uZoom + uPan + vec2(uSeconds * .006, uSeconds * .004);
}

/* Hides the bands that dark gradients show on 8-bit screens. */
float dither() { return (random2(gl_FragCoord.xy).x - .5) / 255.; }
`;

const glslNumber = (value: number) => value.toFixed(4);
const glslColour = (rgb: readonly number[]) => `vec3(${rgb.map(glslNumber).join(", ")})`;

/** A palette of the domain written as a GLSL constructor. */
export const glslPalette = (tone: SkinTone): string => {
  const { dark, base, light } = SKIN_PALETTES[tone];
  return `Palette(${[dark, base, light].map(glslColour).join(", ")})`;
};
