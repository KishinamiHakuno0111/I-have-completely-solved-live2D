# I have completely solved live2D

**[Try the interactive mesh inspector](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=en)** · [中文首页](../README.md) · [Source](../src/)

[MIT-licensed code](../LICENSE) · [Characters and artwork are excluded](../NOTICE.md)

Watch the grain of rice at the corner of Da Fei Yu’s mouth. It stays on her cheek when her mouth opens. The hands move with the bowl. Her collar stays with her shoulders when she tilts her head.

![Da Fei Yu winks, talks and swishes her tail in a recording of the R1 player](../media/dafeiyu.gif)

*Da Fei Yu R1 · 8.64-second loop from a silent 26-second WebGL2 recording · [View the GIF](../media/dafeiyu.gif)*

We built a portrait renderer for visual novel dialogue. It supports small head turns, breathing, gaze, blinking, speech and secondary motion from a single illustrated pose. Artists still need to mark joints, resolve occlusions and calibrate the deformation. Large rotations and new gestures need more artwork. The player runs without an image model or Cubism SDK and does not export Cubism projects.

## Try the geometry

[Open the inspector in your browser](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=en). It requires WebGL2 and runs without a download. Switch languages in the upper right to keep your current pose and selection. For offline use, download the repository, extract it and open [index.html](../index.html).

1. Choose **Head**, press **Reset**, then drag **Nod**. Select **03 Neck** to see how the top follows the head while the base stays with the collar.
2. Select **14 Rice grain** and drag **Turn**. The grain has its own mesh and stays outside the mouth shader’s sampling region.
3. Select **00 Whale tail** and drag **Tail**. The tip swings through an arc while the root stays behind the skirt.

The inspector uses the same [mesh generator](../src/grid.js) and [vertex shader](../src/head.vert.js) as the recording. It draws reduced alpha masks in different colors. The full-resolution artwork, colored layers and game assets are excluded.

## What makes the rig work

1. **Store visible pixels separately from hidden overlaps.** The [splitter](../tools/split.cjs) assigns each visible pixel to one part or a low-alpha residual. This gives us a lossless reassembly test. A second set of textures extends under foreground parts, using neighboring colors and registered artwork to fill newly exposed areas.
2. **Use one coordinate system.** Each crop has its own mesh, but every vertex maps back into the master illustration. The head uses a shallow relief field, the neck blends between two motions, and the hair tips lag behind their roots.
3. **Keep facial detail local.** The [fragment shader](../src/head.frag) samples tilted eyelid curves and the mouth cavity in undeformed face coordinates. The rice grain is a separate mesh drawn last.
4. **Drive speech from the recording clock in the game.** The game uses 50 two-byte samples per second. Its [speech sampler](../src/speech.js) interpolates jaw opening, rounding and spread. The [transition scheduler](../src/transition.js) blends at most two expressions and keeps only the newest queued request. These two modules illustrate the production game’s approach separately from the [standalone R1 player](../src/player.js).

## What we tested

Run `node --test` with Node.js 20 or newer to check the public example. Reassembling the original visible layers and residual pixels reproduced all 3,695,529 nontransparent pixels of the 2160 × 3840 master exactly. In a separate test of the colored rig, 24 combined poses and 156 sampled frames retained full opacity (255/255) inside the face and neck test window. Outlines and half-closed eyelids still need visual inspection.

The standalone R1 recording uses text and punctuation to time its mouth movements. The game uses the position of the recorded voice to sample a 50 Hz curve. The two versions share a design but have different rigs and timing inputs.

## Guides

| English | 中文 |
| --- | --- |
| [Artwork and rigging](architecture.en.md) | [生成与绑定](architecture.md) |
| [Game integration](runtime.en.md) | [游戏运行时](runtime.md) |
| [Rebuilding and testing](reproduction.en.md) | [复现与验收](reproduction.md) |

## Artwork and permissions

The [MIT License](../LICENSE) applies **only to the original code**. Keep the copyright and permission notices in all copies or substantial portions of that code.

Da Fei Yu is a fan interpretation used for this technical demonstration. **Characters, artwork, textures, masks, rig data, demo recordings and other non-code content are excluded**, including art embedded in source files. See the [license scope](../NOTICE.md) for details.
