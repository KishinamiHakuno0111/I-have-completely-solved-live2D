'use strict';
// The natural branch of the production player's two-face scheduler.
// The renderer applies its own easing to phase. The R1 trial instead uses
// continuous expression parameters, so it does not need this tile queue.
function createTransition(first, durationFor = () => 0.235) {
  let current = first,
    pair = null,
    pending = null;
  function select(target) {
    if (pair) {
      pending = target === pair.to ? null : target;
      if (pending !== null) pair.fast = true;
      return;
    }
    if (target === current) return;
    const duration = durationFor(current, target);
    if (!Number.isFinite(duration) || duration <= 0)
      throw RangeError('Invalid transition duration');
    pair = { from: current, to: target, phase: 0, duration, fast: false };
  }
  function step(seconds) {
    if (pair) {
      const dt = Math.min(0.1, Math.max(0, seconds));
      pair.phase = Math.min(1, pair.phase + dt / (pair.fast ? 0.072 : pair.duration));
      if (pair.phase >= 1) {
        current = pair.to;
        pair = null;
        const next = pending;
        pending = null;
        if (next !== null) select(next);
      }
    }
    return pair
      ? { from: pair.from, to: pair.to, phase: pair.phase }
      : { from: current, to: current, phase: 1 };
  }
  return { select, step };
}
if (typeof module !== 'undefined') module.exports = { createTransition };
