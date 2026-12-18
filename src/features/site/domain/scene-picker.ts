/**
 * Which of the pinned scenes of the home is on, read from the scroll.
 *
 * Scene 0 is the small picture before the first one; 1 to `sceneCount` are the scenes.
 * One gesture changes one scene, short or long: a turn of the wheel can be 100 or 900 px. When the gesture ends, the
 * page goes to the resting place of the scene (`sceneRest`), so the next one always starts from the same point. Nobody
 * sees that move, because the screen is pinned. Only a much longer gesture goes on, mark by mark.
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
/** Scroll the picture takes to fill the screen. */
export const PICTURE_GROWTH_PX = 380;
/** Less than this is a hand resting on the wheel, not a gesture. One press of an arrow key is 40. */
const GESTURE_PX = 30;

/** Where the picture starts to grow, before the scenes are pinned. */
export const openingStart = (screenHeight: number): number => -screenHeight * 0.24;

/** Scroll where each scene takes over from the one before. */
export function sceneMarks({ step, firstExtra, screenHeight }: SceneStretch, sceneCount: number): number[] {
  const later = Array.from({ length: sceneCount - 1 }, (_, i) => step * (i + 1) + firstExtra);
  return [openingStart(screenHeight) + FULL_PICTURE_PX, ...later];
}

/**
 * Where the page rests while a scene is on: the first as soon as the picture is open, the last right before the next
 * section comes in, so that leaving never asks for a blind stretch of scroll.
 */
export function sceneRest({ step, firstExtra, screenHeight }: SceneStretch, index: number, sceneCount: number): number {
  if (index === 0) return openingStart(screenHeight) + PICTURE_GROWTH_PX + 40;
  if (index === sceneCount - 1) return step * sceneCount + firstExtra - 2;
  return step * (index + 0.5) + firstExtra;
}

export class ScenePicker {
  private current = -1;
  private lastScroll = 0;
  private turnStart = 0;
  private turnChangedScene = false;
  private direction = 1;
  private pause = 1;

  constructor(private readonly sceneCount: number) {}

  /** Where the page should go now that the gesture ended, or `null` to leave it where it is. */
  restingPlace(stretch: SceneStretch): number | null {
    const end = stretch.step * this.sceneCount + stretch.firstExtra;
    const scroll = this.lastScroll;
    if (this.pause <= TURN_PAUSE_SECONDS || this.current < 1 || scroll < 0 || scroll > end) return null;
    const rest = sceneRest(stretch, this.current - 1, this.sceneCount);
    const leavingUpwards = this.current === 1 && this.direction < 0 && scroll < rest;
    return leavingUpwards || Math.abs(scroll - rest) <= 2 ? null : rest;
  }

  /** The page was moved to the resting place: that was not a gesture. */
  settleAt(scroll: number): void {
    this.lastScroll = scroll;
    this.startTurn(scroll, false);
  }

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
    const slack = step;
    if (past >= slack) return true;
    if (this.turnChangedScene) return past >= 0 && travelled >= step * 1.1;
    return past >= -slack && travelled >= GESTURE_PX;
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
