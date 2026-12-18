import { describe, expect, it } from "vitest";
import { sceneMarks, ScenePicker, sceneRest, SceneSequence, type SceneStretch } from "./scene-picker";

const STRETCH: SceneStretch = { step: 700, firstExtra: 120, screenHeight: 900 };
const END = STRETCH.step * 4 + STRETCH.firstExtra;
const FRAME = 1 / 60;
const rest = (index: number) => sceneRest(STRETCH, index, 4);

/** One gesture: several frames of scroll, a pause, and the page going to its resting place. */
function gesture(picker: ScenePicker, from: number, distance: number): { scene: number; scroll: number } {
  const frames = 12;
  let scene = 0;
  let scroll = from;
  for (let i = 1; i <= frames; i++) scene = picker.pick(from + (distance * i) / frames, FRAME, STRETCH);
  scroll = from + distance;
  for (let i = 0; i < 30; i++) {
    scene = picker.pick(scroll, FRAME, STRETCH);
    const place = picker.restingPlace(STRETCH);
    if (place === null) continue;
    scroll = place;
    picker.settleAt(scroll);
  }
  return { scene, scroll };
}

function startAt(index: number): ScenePicker {
  const picker = new ScenePicker(4);
  picker.pick(rest(index), FRAME, STRETCH);
  return picker;
}

describe("ScenePicker", () => {
  it("lands a link to each scene on that scene", () => {
    for (const index of [0, 1, 2, 3]) {
      expect(new ScenePicker(4).pick(rest(index), FRAME, STRETCH)).toBe(index + 1);
    }
  });

  it.each([40, 100, 250, 480, 750])("changes exactly one scene per gesture of %i px, down and up", (distance) => {
    for (const index of [0, 1, 2]) {
      expect(gesture(startAt(index), rest(index), distance)).toEqual({ scene: index + 2, scroll: rest(index + 1) });
    }
    for (const index of [3, 2, 1]) {
      expect(gesture(startAt(index), rest(index), -distance)).toEqual({ scene: index, scroll: rest(index - 1) });
    }
  });

  it("leaves after the last scene with any gesture, and is not pulled back", () => {
    expect(gesture(startAt(3), rest(3), 100).scroll).toBe(rest(3) + 100);
    expect(rest(3) + 100).toBeGreaterThan(END);
  });

  it("can be left upwards in small steps", () => {
    const picker = startAt(0);
    let state = { scene: 1, scroll: rest(0) };
    for (let i = 0; i < 8; i++) state = gesture(picker, state.scroll, -40);
    expect(state.scene).toBe(0);
  });

  it("puts the marks in order", () => {
    const marks = sceneMarks(STRETCH, 4);
    expect(marks).toEqual([...marks].sort((a, b) => a - b));
    expect(marks).toHaveLength(4);
  });
});

describe("SceneSequence", () => {
  const normal = { immediate: false, firstSceneVisible: true };

  it("never skips a scene, even after a very fast scroll", () => {
    const sequence = new SceneSequence();
    const seen: number[] = [];
    for (let i = 0; i < 400; i++) {
      const shown = sequence.advance(4, FRAME, normal);
      if (seen.at(-1) !== shown) seen.push(shown);
    }
    expect(seen).toEqual([1, 2, 3, 4]);
  });

  it("goes straight to the scene of a link", () => {
    expect(new SceneSequence().advance(3, FRAME, { immediate: true, firstSceneVisible: false })).toBe(3);
  });

  it("does not spend the time of the first scene before it can be seen", () => {
    const sequence = new SceneSequence();
    sequence.advance(1, FRAME, normal);
    for (let i = 0; i < 300; i++) sequence.advance(2, FRAME, { immediate: false, firstSceneVisible: false });
    expect(sequence.shown).toBe(1);
  });
});
