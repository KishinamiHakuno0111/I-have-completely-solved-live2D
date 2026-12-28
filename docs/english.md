# I have completely solved live2D

[中文首页](../README.md) · [Mesh inspector](../index.html) · [Source](../src/)

Watch the grain of rice at the corner of Da Fei Yu’s mouth. It stays on her cheek when her mouth opens. The hands move with the bowl. Her collar stays with her shoulders when she tilts her head.

![Da Fei Yu winks, talks and swishes her tail in a recording of the R1 player](../media/dafeiyu.gif)

This 8.64-second loop comes from a silent 26-second WebGL2 recording. The trial uses text and punctuation to time its mouth movements.

We built a portrait renderer for visual novel dialogue. It supports small head turns, breathing, gaze, blinking, speech and secondary motion from a single illustrated pose. Artists still need to mark joints, resolve occlusions and calibrate the deformation. Large rotations and new gestures need more artwork. The player runs without an image model or Cubism SDK and does not export Cubism projects.

## Try the geometry

Download the repository and open [index.html](../index.html) locally in a WebGL2 browser. No server or dependencies are required. Choose **头颈** for a close-up, press **归零** to reset and drag **点头** to nod. Select part **03** to see the neck follow the head at the top and the collar at the bottom. Select **00** and drag **摆尾** to examine the tail.

The inspector uses the same [mesh generator](../src/grid.js) and [vertex shader](../src/head.vert.js) as the recording. It draws reduced alpha masks in different colors. The full-resolution artwork, colored layers and game assets are excluded.

## What makes the rig work

1. **Store visible pixels separately from hidden overlaps.** The [splitter](../tools/split.cjs) assigns each visible pixel to one part or a low-alpha residual. This gives us a lossless reassembly test. A second set of textures extends under foreground parts, using neighboring colors and registered artwork to fill newly exposed areas.
2. **Use one coordinate system.** Each crop has its own mesh, but every vertex maps back into the master illustration. The head uses a shallow relief field, the neck blends between two motions, and the hair tips lag behind their roots.
3. **Keep facial detail local.** The [fragment shader](../src/head.frag) samples tilted eyelid curves and the mouth cavity in undeformed face coordinates. The rice grain is a separate mesh drawn last.
4. **Drive speech from the recording clock in the game.** The game uses 50 two-byte samples per second. Its [speech sampler](../src/speech.js) interpolates jaw opening, rounding and spread. The [transition scheduler](../src/transition.js) blends at most two expressions and keeps only the newest queued request. These two modules illustrate the production game’s approach separately from the [standalone R1 player](../src/player.js).

Run `node --test` with Node.js 20 or newer to check the public example. The original visible layers reproduced all 3,695,529 nontransparent pixels exactly. In a separate test of the colored rig, 24 combined poses and 156 sampled frames retained full opacity inside the face and neck test window. This leaves outlines, blink transitions and visual quality for manual inspection.

The Chinese guides cover [art preparation and geometry](architecture.md), [game integration](runtime.md) and [rebuilding with private inputs](reproduction.md). The character is a fan interpretation. This project includes no open-source license or grant of commercial rights to the artwork.
