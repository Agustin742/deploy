import { describe, expect, it } from "vitest";
import { sceneMarks, ScenePicker, sceneScroll, SceneSequence, type SceneStretch } from "./scene-picker";

const STRETCH: SceneStretch = { step: 490, firstExtra: 240, screenHeight: 900 };
const FRAME = 1 / 60;

/** One turn of the wheel: several frames of scroll and then a pause. */
function turn(picker: ScenePicker, from: number, distance: number): { scene: number; scroll: number } {
  const frames = 12;
  let scene = 0;
  for (let i = 1; i <= frames; i++) scene = picker.pick(from + (distance * i) / frames, FRAME, STRETCH);
  for (let i = 0; i < 30; i++) scene = picker.pick(from + distance, FRAME, STRETCH);
  return { scene, scroll: from + distance };
}

describe("ScenePicker", () => {
  it("lands a link to each scene on that scene", () => {
    for (const index of [0, 1, 2, 3]) {
      expect(new ScenePicker(4).pick(sceneScroll(STRETCH, index), FRAME, STRETCH)).toBe(index + 1);
    }
  });

  it.each([330, 400, 480])("changes at most one scene per turn of %i px, and reaches the last", (distance) => {
    const picker = new ScenePicker(4);
    let state = { scene: picker.pick(0, FRAME, STRETCH), scroll: 0 };
    const visited = [state.scene];
    while (state.scroll < 2200) {
      const before = state.scene;
      state = turn(picker, state.scroll, distance);
      expect(state.scene - before).toBeLessThanOrEqual(1);
      visited.push(state.scene);
    }
    expect(new Set(visited)).toEqual(new Set([1, 2, 3, 4]));
  });

  it("goes back when the scroll goes back", () => {
    const picker = new ScenePicker(4);
    picker.pick(sceneScroll(STRETCH, 2), FRAME, STRETCH);
    expect(turn(picker, sceneScroll(STRETCH, 2), -450).scene).toBe(2);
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
