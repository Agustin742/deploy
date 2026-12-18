/**
 * Which of the pinned scenes of the home is on, read from the scroll. It never moves the scroll.
 *
 * Scene 0 is the small picture before the first one; 1 to `sceneCount` are the scenes.
 * A turn of the wheel is 300 to 500 px long, so fixed marks alone would skip a scene or ask for a second turn
 * depending on where the last one ended. Each turn may therefore change one scene a bit before its mark; a longer
 * turn goes on mark by mark.
 */

export interface SceneStretch {
  /** Scroll between two scenes, in pixels. */
  step: number;
  /** Extra scroll the first scene gets. */
  firstExtra: number;
  screenHeight: number;
}

/** A pause this long between scroll events starts a new turn. */
const TURN_PAUSE_SECONDS = 0.25;
const FULL_PICTURE_PX = 200;

/** Where the picture starts to grow, before the scenes are pinned. */
export const openingStart = (screenHeight: number): number => -screenHeight * 0.24;

/** Scroll where each scene takes over from the one before. */
export function sceneMarks({ step, firstExtra, screenHeight }: SceneStretch, sceneCount: number): number[] {
  const later = Array.from({ length: sceneCount - 1 }, (_, i) => step * (i + 1) + firstExtra);
  return [openingStart(screenHeight) + FULL_PICTURE_PX, ...later];
}

/** Scroll where a link to a scene lands: the middle of its stretch. */
export const sceneScroll = ({ step, firstExtra }: SceneStretch, index: number): number =>
  step * (index + 0.5) + firstExtra * (index ? 1 : 0.5);

export class ScenePicker {
  private current = -1;
  private lastScroll = 0;
  private turnStart = 0;
  private turnChangedScene = false;
  private direction = 1;
  private pause = 1;

  constructor(private readonly sceneCount: number) {}

  /** `scroll` is measured from the top of the pinned section. */
  pick(scroll: number, seconds: number, stretch: SceneStretch): number {
    if (this.current >= 0 && scroll === this.lastScroll) {
      this.pause += seconds;
      return this.current;
    }
    const marks = sceneMarks(stretch, this.sceneCount);
    const moved = scroll - this.lastScroll;
    const jumped = this.current < 0 || Math.abs(moved) > stretch.screenHeight * 0.9;
    this.followTurn(scroll, Math.sign(moved));

    // Coming back up, the last scene is shown before the turn can change it.
    if (scroll > stretch.step * this.sceneCount + stretch.firstExtra) this.startTurn(scroll, true);
    if (jumped) this.current = marks.filter((mark) => scroll >= mark).length;
    else while (this.reachesNext(scroll, marks, stretch.step)) this.changeScene(scroll);
    return this.current;
  }

  private followTurn(scroll: number, direction: number): void {
    if (this.pause > TURN_PAUSE_SECONDS || direction !== this.direction) {
      this.startTurn(this.lastScroll, false);
      this.direction = direction;
    }
    this.pause = 0;
    this.lastScroll = scroll;
  }

  private startTurn(scroll: number, changedScene: boolean): void {
    this.turnStart = scroll;
    this.turnChangedScene = changedScene;
  }

  private changeScene(scroll: number): void {
    this.current += this.direction;
    this.startTurn(scroll, true);
  }

  private reachesNext(scroll: number, marks: number[], step: number): boolean {
    const index = this.direction > 0 ? this.current : this.current - 1;
    if (this.direction === 0 || index < 0 || index >= marks.length) return false;
    const past = (scroll - marks[index]) * this.direction;
    if (index === 0) return past >= 0;
    const travelled = Math.abs(scroll - this.turnStart);
    const slack = step * 0.75;
    if (past >= slack) return true;
    if (this.turnChangedScene) return past >= 0 && travelled >= step * 1.1;
    return (past >= 0 && travelled >= 60) || (past >= -slack && travelled >= 150);
  }
}

/** Seconds each scene stays at least, from the small picture on. */
const MINIMUM_STAY = [0, 1.1, 0.8, 0.8, 0.8];

/** Follows the picked scene one at a time, and keeps each one long enough to be seen. */
export class SceneSequence {
  shown = 0;
  /** Seconds since one scene last gave way to another. */
  sinceChange = Infinity;
  private sinceShown = 0;

  advance(picked: number, seconds: number, options: { immediate: boolean; firstSceneVisible: boolean }): number {
    this.sinceShown += seconds;
    this.sinceChange += seconds;
    if (picked === this.shown) return this.shown;
    if (options.immediate || picked === 0) {
      this.shown = picked;
      this.sinceShown = 0;
      return this.shown;
    }
    // The time of the first scene starts when it can be seen.
    if (this.shown === 1 && !options.firstSceneVisible) this.sinceShown = 0;
    if (this.sinceShown < MINIMUM_STAY[this.shown]) return this.shown;
    if (this.shown) this.sinceChange = 0;
    this.shown += Math.sign(picked - this.shown);
    this.sinceShown = 0;
    return this.shown;
  }
}
