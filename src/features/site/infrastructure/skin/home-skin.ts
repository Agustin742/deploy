import type { SkinTone } from "../../domain/tones";
import { glslPalette, SKIN_GLSL } from "./skin-glsl";

/** Order of the colours inside `uToneMix`. */
export const HOME_TONES: readonly SkinTone[] = ["blue", "lime", "pale"];

/** A round body that changes colour, place and size. */
export const HOME_SKIN = /* glsl */ `${SKIN_GLSL}
uniform vec3 uBody;        // centre and radius
uniform vec2 uLightSource; // direction the light comes from
uniform vec3 uToneMix;     // how much of each colour: ${HOME_TONES.join(", ")}

Palette mixedPalette() {
  Palette a = ${glslPalette(HOME_TONES[0])};
  Palette b = ${glslPalette(HOME_TONES[1])};
  Palette c = ${glslPalette(HOME_TONES[2])};
  return Palette(
    uToneMix.x * a.dark + uToneMix.y * b.dark + uToneMix.z * c.dark,
    uToneMix.x * a.base + uToneMix.y * b.base + uToneMix.z * c.base,
    uToneMix.x * a.light + uToneMix.y * b.light + uToneMix.z * c.light
  );
}

void main() {
  vec2 point = screenPoint();
  Hand hand = handAt(point);
  vec2 fromCentre = (point - uBody.xy) * vec2(1., 1.12) / uBody.z;
  float radius = length(fromCentre);
  float edge = smoothstep(1.02, .86, radius) * uLight;
  float visible = max(edge, min(1., hand.strength * 1.5));
  /* most of the screen is plain night: leave before any of the costly work */
  if (visible < .004) { gl_FragColor = vec4(NIGHT + dither(), 1.); return; }

  vec2 p = skinPoint(point, hand);
  float spot = spotDistance(p, uSpotSize);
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
  gl_FragColor = vec4(colour + dither(), 1.);
}
`;
