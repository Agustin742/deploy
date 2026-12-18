import type { SkinPose } from "../../domain/home-poses";
import { Spring, type SpringFeel } from "../../domain/motion";
import { HOME_TONES } from "../../infrastructure/skin/home-skin";
import type { Uniforms } from "../../infrastructure/skin/webgl-program";

/** Slower than the scroll: the skin changes place like something heavy. */
const BODY_FEEL: SpringFeel = { stiffness: 26, damping: 11.5, mass: 0.8 };

/** Moves the skin from one pose to the next. */
export function createPoseFollower(first: SkinPose) {
  const flatten = (pose: SkinPose) => [
    pose.zoom,
    pose.spotSize,
    ...pose.pan,
    ...pose.body,
    ...pose.light,
    ...HOME_TONES.map((tone) => (tone === pose.tone ? 1 : 0)),
  ];
  const springs = flatten(first).map((value) => new Spring(value, BODY_FEEL));

  return {
    aim(pose: SkinPose, immediately: boolean) {
      flatten(pose).forEach((value, i) => {
        if (immediately) springs[i].jumpTo(value);
        else springs[i].target = value;
      });
    },
    uniforms(dt: number, sinking: number): Uniforms {
      const [zoom, spotSize, panX, panY, bodyX, bodyY, radius, lightX, lightY, ...toneMix] = springs.map((s) => s.advance(dt));
      return {
        uZoom: zoom,
        uSpotSize: spotSize,
        uPan: [panX, panY],
        uBody: [bodyX, bodyY - sinking, radius],
        uLightSource: [lightX, lightY],
        uToneMix: toneMix,
      };
    },
  };
}
