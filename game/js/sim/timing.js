/**
 * Arts are generators: each `yield` waits one frame and returns its length.
 * `over` runs fn(t, dt) every frame while t goes from 0 to 1.
 */
export function* over(seconds, fn) {
  for (let time = 0; time < seconds;) {
    const dt = yield;
    time += dt;
    fn?.(Math.min(1, time / seconds), dt);
  }
}
/** Lets time pass in a script: `yield* wait(0.2)`. */
export const wait = (seconds) => over(seconds);

/** Easing, for t from 0 to 1. */
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeIn = (t) => t ** 3;
export const TAU = Math.PI * 2;
