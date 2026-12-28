'use strict';
// Adapted from the game's TwoFrameSpeech.frame(). Decode once per utterance.
// Bind to the performer on screen, not the name displayed over the subtitle.
function makeSpeechTrack([performer, base64] = []) {
  if (!performer || !base64) return () => null;
  const bytes = Uint8Array.from(atob(base64), (value) => value.charCodeAt(0));
  if (bytes.length % 2) throw new Error('A lip sample must contain two bytes');
  return function sample(actor, seconds) {
    if (actor !== performer || !Number.isFinite(seconds) || seconds < 0) return null;
    const t = seconds * 50;
    const frame = Math.floor(t),
      i = frame * 2;
    if (i >= bytes.length) return null;
    const f = t - frame;
    const a = bytes[i],
      b = bytes[i + 1];
    const c = bytes[i + 2] ?? 0,
      d = bytes[i + 3] ?? 0;
    const mix = (x, y) => x + (y - x) * f;
    return {
      binary: (f < 0.5 ? a : c) >> 7,
      jaw: mix(a & 127, c & 127) / 127,
      round: mix(b & 15, d & 15) / 15,
      spread: mix(b >> 4, d >> 4) / 15,
    };
  };
}
if (typeof module !== 'undefined') module.exports = { makeSpeechTrack };
