# How the game renders a frame

[Home](english.md) · [Live inspector](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=en) · [Artwork and rigging](architecture.en.md) · [Rebuilding and testing](reproduction.en.md) · [中文](runtime.md)

Chapter 3 of the *Qingxiao* (《青霄恋华录》) production playbook traces the path from early rigging trials to the WebGL2 renderer. Chapter 4 covers speech preparation. This guide follows the shipped game’s `LivePortrait.tsx`, `Portrait.tsx`, `TwoFrameSpeech.ts` and `qx-live/live.js`. LiveRT, QX and Frost appear in the loader, player and renderer respectively. The earlier Cubism experiments stayed outside the shipped runtime.

Da Fei Yu R1 uses the same layering and projection principles, with new geometry, occlusion rules, facial details and cameras. This repository includes the R1 splitter, shaders and player, plus two standalone examples adapted from the game. The full game, recordings and character catalog remain in the original project.

| | *Qingxiao* | Da Fei Yu R1 |
| --- | --- | --- |
| Canvas and loading | 3328 × 4992 surface, loaded by character, outfit and expression | 2160 × 3840 master, one character in an offline player |
| Character state | Character, outfit, expression, scripted action and speaking performer tracked separately | Neutral, smug, eating and happy expressions plus independent actions |
| Expressions | Blend the current and target tiles in an atlas | Three continuous weights approach a target. All zero gives the neutral face. |
| Speech | Sample a 50 Hz curve at the actual audio position | Time mouth movements from text and punctuation, with no audio |
| Fallback | The three-layer static renderer can still display two mouth frames | The full player shows the original illustration. The public inspector links to the recording. |

## 1. Resolve the character once for both renderers

The script resolves `actor / form / face` and passes the same asset description to both renderers. The static renderer places the body at the origin, the face at `fx, fy` and the foreground at `x, y`. Composite the three layers at full resolution before scaling. Filtering complementary translucent edges separately can open a thin seam. When the expression changes, redraw just the face rectangle and restore the foreground over it.

In the animated path, `Player.change` overlaps loading the rig with decoding textures and building the surface. Main characters have independent head parts over the shared surface. Some supporting characters use a three-column, two-row expression atlas. Each tile has an eight-pixel gutter on all sides so samples near the edge still see neighboring skin and foreground colors. More than six expressions require changes to the atlas layout and shader together.

The original game uses numeric ranges for 18 main-character outfits, three boss phases and the supporting cast. For a new cast, key the canvas, expression table, rig type and pivots by `actor/form`. You can reuse compatible head data across outfits, but check the collar, waist, accessories and hair tips again. If a phase change moves the face rectangle, rebuild the rig and keep the same audio clock when a spoken line spans the cut.

## 2. Honor the most recent selection

Two independent timing rules keep the portrait consistent during rapid input.

- **Asynchronous loading.** Increment a request ID whenever a character or outfit changes. Check it after decoding, compilation and upload. Mark unfinished requests stale on unmount. The replacement becomes visible only after `step(0)` draws its first frame. An older request that finishes late cannot take over the canvas.
- **Overlapping expression changes.** Suppose A → B is in progress when the reader requests C and then D. Finish the current transition toward B faster, remember D and continue with B → D. Selecting B again clears the pending target. Only two face textures contribute to any frame.

[transition.js](../src/transition.js) extracts the game’s natural transition scheduler. The default duration is 235 ms. The game allows per-expression overrides and uses 295 ms when either index is 15 or higher. During rapid input, the remaining progress advances at a rate equivalent to a full transition in 72 ms. The scheduler returns linear `phase`. The drawing code supplies the easing.

Run the JavaScript examples from the `docs` directory.

```js
const { createTransition } = require('../src/transition.js')
const face = createTransition('calm')
face.select('smile')
face.step(0.05)
face.select('shock')
face.select('proud')
console.log(face.step(0.08)) // { from: 'smile', to: 'proud', phase: 0 }
```

## 3. Tune each source of motion independently

The game’s `Motion` controller generates breathing, gaze, blinks and idle weight shifts, then blends in one-shot actions. Entering a new expression triggers its associated gesture once. If the previous gesture started less than 1.05 seconds ago, amplitude drops to 32%. Otherwise, returning to the previous expression within 2.35 seconds uses 45%. Three lines in the same expression can share a single nod.

A blink reaches full closure at roughly 83 ms, holds until 119 ms and finishes reopening at 269 ms. The game staggers later blinks. R1 schedules six on a fixed 26-second timeline for comparable recordings. Speech takes over from chewing while a smile can retain a baseline mouth opening.

Hair tips and ornaments respond more slowly than the skull. The game integrates springs in substeps of at most 1/120 second. R1’s [sample function](../src/player.js) uses phase-shifted curves, head roll and damped oscillations. When reducing lateral sway in the game, we multiplied just the idle component by `0.5`. Scripted turns and leaning gestures keep their amplitude. The outer stage handles entrances, screen shake and knockback.

## 4. Three ways to draw speech from one playback clock

Start with the final edited voice recording. Align the transcript to the actual syllable timings. At 24 kHz, measure energy every 480 samples. Vowel sounds guide jaw opening, rounding and spreading. Close the lips near silence and lip-closure consonants. Regenerate the affected curves after trimming pauses, changing speed or recording a new take. This repository includes the **curve reader**. Speech recognition and curve production run separately.

Each line stores `[performer ID, Base64 curve]`. The performer can be empty, so an off-screen voice can play without animating anyone’s mouth. Each second contains 50 samples of two bytes each.

| Byte | Bits | Channel | Sampling rule |
| --- | --- | --- | --- |
| 0 | 7 | Open or closed | Nearest sample |
| 0 | 0–6 | Jaw opening | Divide by 127 and interpolate linearly |
| 1 | 0–3 | Lip rounding | Divide by 15 and interpolate linearly |
| 1 | 4–7 | Lip spreading | Divide by 15 and interpolate linearly |

In this synthetic test the mouth is closed at 0 ms and fully open and rounded at 20 ms. At 10 ms the continuous channels are halfway between samples.

```js
const { makeSpeechTrack } = require('../src/speech.js')
const bytes = Buffer.from([0, 0, 255, 15, 0, 0])
const read = makeSpeechTrack(['fish', bytes.toString('base64')])
console.log(read('fish', 0.010)) // { binary: 1, jaw: 0.5, round: 0.5, spread: 0 }
console.log(read('other', 0.010)) // null
```

The [reader](../src/speech.js) decodes once per line. Pass the on-screen actor and the line’s current audio position in seconds each frame. Send a stop signal on pause, completion, skip or a missing curve. A `null` result means the previous speech contribution must be cleared so the face can return to its expression’s mouth shape. Subtitle typing speed and rendered frame count cannot tell you which audio sample is playing.

| Rendering path | How it consumes the sample |
| --- | --- |
| Static | Look up the two-frame mouth texture and coordinates by `actor/form/face`. Update only on open/closed changes and restore the underlying pixels at the end. |
| Simple animation | Use the binary flag and the configured opening for the combination. The default opening is 0.73. |
| Continuous animation | Send `jaw / round / spread` to the `speech` channel every frame. |

## 5. Frame pacing and recovery

The game uses the active frame rate during speech and for 1.8 seconds after changing character, outfit or expression. Accumulating the next frame deadline preserves fractional intervals across display refreshes. The renderer clamps a frame step to 0–0.1 seconds and resets its clock when the tab returns to the foreground. The standalone R1 player caps its step at 0.08 seconds.

| Game preset | Active / idle fps | Maximum buffer height |
| --- | --- | --- |
| Power saving | 24 / 15 | 1200 |
| Balanced | 30 / 20 | 4992 |
| High quality | 60 / 30 | 4992 |
| Static | No animation loop | Controlled by the static component |

Changing a preset affects scheduling and buffer size. Revealing the next subtitle character leaves textures intact. Drawing stops in a pause menu or background tab. A failed WebGL2 initialization, image decode, shader compilation or lost graphics context triggers the static renderer. Release textures, vertex arrays, buffers and programs when unmounting.

For an integration test, put three characters on screen. Change the speaker’s outfit halfway through a line, skip ahead to the next speaker, reload a save at the first line, then disable WebGL2. Check for late textures, leftover mouth motion and misplaced characters across each transition.
