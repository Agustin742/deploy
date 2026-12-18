import { glslPalette, SKIN_GLSL } from "./skin-glsl";

/** A body with a narrow neck, like a bottle, that the scroll opens. On phones it lies on its side. */
export const BUSINESS_SKIN = /* glsl */ `${SKIN_GLSL}
uniform vec4 uNeck;       // centre across, centre along, half width of the neck, half width of the body
uniform float uLyingDown; // 1 on phones

const float NECK_LENGTH = .03;

void main() {
  vec2 point = screenPoint();
  Hand hand = handAt(point);
  bool lying = uLyingDown > .5;

  vec2 q = lying ? point.yx : point;
  float along = q.y - uNeck.y, across = q.x - uNeck.x;
  float openness = along * along / (along * along + NECK_LENGTH);
  float halfWidth = mix(uNeck.z, uNeck.w, openness);
  float widening = (uNeck.w - uNeck.z) * 2. * along * NECK_LENGTH / ((along * along + NECK_LENGTH) * (along * along + NECK_LENGTH));

  float radius = abs(across) / halfWidth;
  float edge = smoothstep(1.01, .9, radius) * uLight;
  float visible = max(edge, min(1., hand.strength * 1.4));
  if (visible < .004) { gl_FragColor = vec4(NIGHT + dither(), 1.); return; }

  /* spots shrink inside the neck, so it still reads as skin when it is thin */
  float narrow = 1. - smoothstep(.1, .5, uNeck.z);
  float spotSize = uSpotSize * mix(1., .3 + .7 * smoothstep(0., .22, abs(along)), narrow);
  vec2 p = skinPoint(point, hand);
  float spot = spotDistance(p, spotSize);
  vec2 bump = bumpAt(p, spot);

  float k = min(radius, 1.);
  vec3 body = vec3(across / halfWidth / 1.06, -widening * k * .5, sqrt(1. - k * k) + .12);
  if (lying) body.xy = body.yx;
  vec3 normal = normalize(normalize(body) - vec3(bump, 0.));
  vec3 light = normalize(vec3(-.45, .8, .5));
  float diffuse = max(dot(normal, light), 0.) * smoothstep(1.01, .93, radius);
  float shine = shineOf(normal, light) * edge;
  float amount = lightAmount(diffuse, edge, bump, hand);

  Palette palette = ${glslPalette("lime")};
  vec3 colour = mix(NIGHT, spottedSkin(palette, amount, shine, spot), visible * smoothstep(0., .16, amount));
  gl_FragColor = vec4(colour + dither(), 1.);
}
`;
