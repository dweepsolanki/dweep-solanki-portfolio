import { range } from './motion';

/**
 * The last scenes are one continuous shot: each starts on the same screen the
 * one before it ends on. A scene is not there until its own scroll starts, and
 * when it is over it stays where it is and is gone, instead of scrolling off.
 * `y` and `run` in screens; `fades`: when, or false where the scene sees to it
 * itself.
 *
 * Such a section lies over the last screen of the scene before it, so it lets
 * clicks through (`pointer-events-none`), and only its stage takes them.
 */
export function handover(stage: HTMLElement, y: number, run: number, fades: boolean | readonly [number, number] = true) {
  // Page heights are rounded to whole pixels, so its very end can be a little past `run`.
  const past = y - run < 0.004 ? 0 : y - run;
  stage.style.transform = past ? `translate3d(0, ${past * stage.offsetHeight}px, 0)` : '';
  stage.style.opacity = String(y < 0 ? 0 : fades ? 1 - range(past, ...(fades === true ? ([0, 0.12] as const) : fades)) : 1);
  // Its own way out has no more use (SkipScene).
  stage.toggleAttribute('data-over', past > 0);
  stage.style.pointerEvents = y < 0 || past > 0 ? 'none' : '';
}
