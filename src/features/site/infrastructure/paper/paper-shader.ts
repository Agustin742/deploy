export const PAPER_VERTEX = /* glsl */ `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aFlat;

uniform vec2 uScreen;      // pixels
uniform vec2 uOrigin;      // centre of the sheet, in pixels from the centre of the screen, y up
uniform float uScale;      // pixels one sheet is wide
uniform float uSheetHeight;
uniform float uSway;       // turn of the calendar around its nail
uniform vec3 uShadow;      // x: 1 when painting a shadow; yz: softness of this sample

out vec3 vPosition;
out vec3 vNormal;
out vec2 vUv;
out float vHeight;     // above the wall

void main() {
  vec3 p = aPosition;
  vec2 nail = vec2(0., uSheetHeight * .5 + .13);
  vec2 arm = p.xy - nail;
  p.xy = nail + vec2(arm.x * cos(uSway) - arm.y * sin(uSway), arm.x * sin(uSway) + arm.y * cos(uSway));
  vHeight = p.z;
  if (uShadow.x > .5) {
    // The further from the wall, the further and the softer its shadow falls.
    p.xy += p.z * vec2(.3, -.42) + uShadow.yz * (.008 + p.z * .2);
    p.z = 0.;
  }
  vPosition = p;
  vNormal = aNormal;
  vUv = aFlat / vec2(1., uSheetHeight) + .5;
  vec3 pixels = vec3(uOrigin, 0.) + p * uScale;
  float w = max(.15, 1. - pixels.z / (uScreen.y * 2.4));
  gl_Position = vec4(pixels.xy / (uScreen * .5), -pixels.z / (uScreen.y * 5.) * w, w);
}`;

export const PAPER_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec3 vPosition;
in vec3 vNormal;
in vec2 vUv;
in float vHeight;

uniform sampler2D uPrint;
uniform vec3 uBack;
uniform float uFaceted;
uniform float uPlain;      // 1 paints only the colour of the paper
uniform float uTorn;       // 0 whole sheet, 1 the sheet that came off, 2 the strip that stays
uniform vec3 uShadow;
uniform float uShadowStrength;
out vec4 color;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float rough(float x) { return mix(hash(floor(x)), hash(floor(x) + 1.), smoothstep(0., 1., fract(x))); }

void main() {
  float edge = .93 + rough(vUv.x * 23.) * .012 + rough(vUv.x * 90.) * .005;
  if (uTorn > 1.5 ? vUv.y < edge : uTorn > .5 && vUv.y > edge) discard;
  if (uShadow.x > .5 && uPlain < .5 && texture(uPrint, vUv).a < .5) discard;
  if (uShadow.x > .5) { color = vec4(0., 0., 0., .016 * uShadowStrength * (1. - smoothstep(.15, .9, vHeight))); return; }

  vec3 facet = normalize(cross(dFdx(vPosition), dFdy(vPosition)));
  vec3 bend = normalize(gl_FrontFacing ? vNormal : -vNormal);
  vec3 normal = uFaceted > .5 ? facet : bend;
  float light = .5 + .66 * max(0., dot(normal, normalize(vec3(-.36, .5, .8))));

  vec4 print = texture(uPrint, vUv);
  if (uPlain < .5 && print.a < .02) discard;
  // The print shows faintly through the paper.
  vec3 back = mix(uBack, print.rgb, .07);
  vec4 paper = uPlain > .5 ? vec4(uBack, 1.) : gl_FrontFacing ? print : vec4(back, 1.);
  float fibre = uTorn > .5 ? 1. - smoothstep(0., .006, abs(vUv.y - edge)) : 0.;
  paper.rgb = mix(paper.rgb, vec3(.97), fibre * .8);
  color = vec4(min(paper.rgb * light, paper.a), paper.a);
}`;
