# Rebuilding and testing

[Home](english.md) · [Live inspector](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=en) · [Artwork and rigging](architecture.en.md) · [Game integration](runtime.en.md) · [中文](reproduction.md)

## Try it online or test it locally

[Open the mesh inspector](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=en) in a WebGL2 browser. You can change languages in the upper right. To work offline, download and extract the repository and open [index.html](../index.html). The page loads ordinary scripts and embeds the coverage masks. No server, account or API key is needed.

[![Da Fei Yu’s mesh inspector with part selection, camera controls and five pose sliders](../media/mesh.en.png)](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=en)

The inspector shares the [R1 grid generator](../src/grid.js) and [vertex shader](../src/head.vert.js) with the full player. The [inspector interface](../src/inspector.js) drives synthetic test motions and uses single-channel coverage masks. Each mask dimension is a quarter of the original crop dimension, rounded up. The key assigns a color to each part. Fine grid lines fade at small scales to reduce moiré. Use this view to inspect joints and draw order. Check seams between colored textures in the full player.

Run the following command from the repository root with Node.js 20 or later. It has no third-party dependencies.

```sh
node --test
```

Tests cover crop bounds, mesh indices, mask correspondence, rapid expression changes, speech bit layout, interpolation and stop conditions. They run without source artwork and generate no colored layers.

For optional browser checks, install Playwright and Chromium. If `BROWSER_PATH` points to a compatible browser executable, you can skip the browser download. The [browser test](../tools/check-inspector.cjs) checks language switching, poses, cameras, narrow viewports and the WebGL2 fallback. The first test command opens local files and the second visits GitHub Pages.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tools/check-inspector.cjs
node tools/check-inspector.cjs --live
```

## Rebuild the colored player with the original R1 inputs

The following PNGs are private production inputs. If you have them, keep them outside the repository or under the ignored `private/` directory. The folder name `api` is historical. These scripts make no image-generation requests.

```text
private/
  master.png
  api/
    01-rear.png
    02-front.png
    03-face.png
    04-costume.png
```

All five inputs are 2160 × 3840 RGBA PNGs. The master’s SHA-256 is `82153d091276e4fafa7b5049f6c7852f77480b362dd0b798da17e61f804c5338`. For a different character, follow the [rigging guide](architecture.en.md) to measure landmarks and update the region, projection and sampling parameters first.

```sh
npm install --no-save --package-lock=false sharp @napi-rs/canvas playwright
node tools/split.cjs private
node tools/pack.cjs private dist/rebuilt/rig
```

- [split.cjs](../tools/split.cjs) creates `native/`, `rig/` and `proof/` under `dist/rebuilt/`. It decodes the saved crops again to verify reconstruction. Running it again updates those outputs.
- [pack.cjs](../tools/pack.cjs) checks the master hash, canvas and part order. It embeds the artwork and [player](../src/player.js) in `dist/stage.html`. If you already have the master, `private/rig/manifest.json` and matching PNGs, run `node tools/pack.cjs private` directly. That step needs no extra dependencies or new split.
- [masks.cjs](../tools/masks.cjs) is optional. Run `node tools/masks.cjs dist/rebuilt/rig` to export reduced coverage masks to `dist/masks.js` for comparison with the [public example](../example/masks.js). These masks contain only coverage.
- Keep `dist/` out of public archives. It is ignored by Git because it can contain full-color artwork or enough layers to reconstruct it.

To test the colored page, use Playwright’s Chromium or set `BROWSER_PATH` to a compatible local executable and skip the download.

```sh
npx playwright install chromium
node tools/check.cjs
```

[check.cjs](../tools/check.cjs) opens `dist/stage.html` locally, blocks HTTP requests and writes `dist/proof/qa.json`, six eye and mouth states, combined poses and desktop and narrow-screen screenshots. The recorded run used Node.js 24, sharp 0.35.5, @napi-rs/canvas 0.1.100, Playwright 1.62.1 and headless Edge.

## R1 validation results

See the [part manifest](../example/rig.js) and [recorded test results](../example/qa.json).

| Check | Method | Result |
| --- | --- | --- |
| Visible reconstruction | Read back the crops. Check overlaps, alpha at every pixel and RGB at visible pixels. | 3,695,529 visible pixels, zero differences |
| Combined poses | 3 yaw values × 2 pitch × 2 roll × 2 breathing states | 24 combinations |
| Timeline samples | Six samples per second across 26 seconds | 156 frames |
| Interior coverage | Read a 360 × 665 window at source resolution, x=860…1219 and y=375…1039 inclusive | Minimum alpha 255 across 180 readbacks. Zero pixels below 227. |
| Interaction | Compare with the master, pause, switch to half speed, change cameras, backgrounds and actions, start and stop simulated speech, then check a 390-pixel viewport | No page exceptions or horizontal overflow |

The exact reconstruction result applies to the visible `native` layers. The moving textures add margins and adjust alpha, so a rendered frame can differ from the source. The coverage audit only measures the interior of the face and neck. It cannot catch color errors, shimmering hair outlines, doubled lip lines or an unnatural half-blink. Check open, half-closed and closed eyes, half-open lips and sudden stops against black and white backgrounds at full resolution. Repeat at dialogue scale and half speed.

## Recreate the README recording

The [GIF](../media/dafeiyu.gif) uses a silent 1440 × 1440 recording at 30 fps. First comes the upper-body shot from 20.60 seconds to the end, followed by the full-body shot from 6.85 to 10.05 seconds. The original full-body shot exaggerated the tail swing. The output loops indefinitely at 480 × 480, with 108 frames of 80 ms each. The source video is excluded.

If you have the original recording, replace `trial.mp4` below with its path and run this command from the repository root to create a separate preview.

```sh
ffmpeg -i trial.mp4 -filter_complex "[0:v]trim=start=20.6,setpts=PTS-STARTPTS[a];[0:v]trim=start=6.85:end=10.05,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0,fps=25/2,scale=480:-1:flags=lanczos,split[x][y];[x]palettegen=stats_mode=full[p];[y][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" -an -loop 0 preview.gif
```
