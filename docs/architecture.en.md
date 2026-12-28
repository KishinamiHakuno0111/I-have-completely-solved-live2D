# From one illustration to 15 moving parts

[Home](english.md) · [Live inspector](https://kishinamihakuno0111.github.io/I-have-completely-solved-live2D/?lang=en) · [Game integration](runtime.en.md) · [Rebuilding and testing](reproduction.en.md) · [中文](architecture.md)

Start with the chin. In the original drawing, a single ink line separates the face from the neck. When the character nods, that line must travel with the face and reveal skin beneath it. Give the line to both layers and the chin doubles. Give it only to the face without filling in the missing skin and a transparent seam opens up.

We store **which part owns each visible pixel** separately from **how far each moving texture extends**. The first representation lets us reconstruct the illustration exactly. The second lets neighboring parts overlap behind an occluder. Both use the original drawing’s coordinates, so the head, neck and collar can follow different motion weights without losing their alignment.

## 1. Four representations of one portrait

```mermaid
flowchart TD
    A["Master image · origin, dimensions and hash"] --> B["Landmarks, contours and draw order"]
    A --> C["Additional artwork · hair, face and outfit"]
    B --> D["Native crops · one owner per visible pixel"]
    D --> E["Reassemble at full size · compare color and alpha"]
    D --> F["Rig textures · overlaps allowed"]
    C --> F
    C --> G["Eye and mouth detail textures"]
    A --> G
    F --> H["Vertex stage · meshes, depth and joint weights"]
    I["Pose, expression, gaze and speech"] --> H
    I --> J["Fragment stage · sample lids and mouth"]
    H --> J
    G --> J
    J --> K["Composite from back to front"]
```

| Representation | What we keep | What we can check |
| --- | --- | --- |
| Source artwork | The approved master, the face without bangs, complete back hair and candidate fills for the outfit, hands and props | Does the art cover everything that a head turn could reveal? |
| Visible crops, `native` | One owner per pixel, original RGBA, crop rectangles and low-alpha residuals | Can we reconstruct the master at its original size? |
| Moving layers, `rig` | Textures with hidden margins, meshes, pivots, weights and detail textures | Does relative motion reveal gaps, color bleeding or doubled outlines? |
| Runtime assets | R1 bundles the crops, master, detail textures, shaders and player in one offline page. The game shares body, expression and foreground layers across its two renderers. | Are the intended parts actually drawn? Can the reader continue if WebGL fails? |

Source layers, runtime meshes and static layers each serve a different purpose. A character in *Qingxiao* can use six geometric parts and a face atlas. Da Fei Yu uses fifteen meshes.

## 2. Where generated artwork helps

The R1 master measures 2160 × 3840 pixels. The origin is at the upper left, with x increasing to the right and y increasing downward. At full resolution, mark the pivot behind the ear, each eye’s tilt, the tip of the nose, jawline, neck contours, collar, hair roots and points of contact between the fingers and the bowl. Use thumbnails only to assess framing.

We made four separate image edits from the same transparent master. Each request specified exactly which occluders to remove and asked for the **same canvas, position, scale and transparent background**.

| Input | What to request | How the rig uses it |
| --- | --- | --- |
| `01-rear` | Keep the back hair and reconstruct the strands behind the head, shoulders and arms. Preserve the direction of the tips. | Retain original colors near the seam and blend in the new paint deeper under the occluder. |
| `02-front` | Isolate the fringe, front hair and ornaments. Keep fine strands and the spaces between them. | Check the front boundary and fill a narrow strip just inside it. |
| `03-face` | Remove the fringe. Complete the forehead and brow ends. Keep the head tilt, close the eyes naturally and paint a slightly open mouth with an interior. | Align the result before cropping eye and mouth details. Use the face underneath the fringe as a hidden margin. |
| `04-costume` | Remove hair and tail. Preserve how the shoulders, neck, clothes, hands and bowl meet. | Distinguish fabric from back hair and supply hidden colors for the shoulder and neck. |

Matching canvas dimensions still leave room for small shifts in ink lines or facial features. Compare each result against the master before taking a sample. An artist sets the jaw contour, occlusion order, mouth corners and usable motion range. The [splitter](../tools/split.cjs) reads existing PNGs locally and makes no image-generation requests.

## 3. Turning visible crops into moving layers

### Assign each visible pixel to one part

`owner[y * W + x]` holds one part ID. We rasterize hand-drawn contours and refine them using source color, draw order and local rules. Along the chin, we search up to four pixels above and below a guide for the ink stroke. The face owns the stroke. The neck starts at the skin below it. Bangs crossing the eyelashes need their own boundary rules.

The largest alpha value in this master is 254. A test restricted to pixels with alpha 255 would inspect nothing. R1 stores the 436,976 pixels with alpha 1–3 in `subpixel.png`. The remaining 3,258,553 visible pixels go into 15 crops. Each crop carries `[x, y, width, height]`. On reassembly we test for overlaps, compare all alpha values and check RGB wherever the source is visible.

### Extend each crop under foreground parts

The thresholds below belong to this drawing. Recalibrate them when the source changes.

1. Write the untouched crop to `native`. Use a separate working buffer for the moving texture. Seed a queue with pixels whose alpha is at least 190.
2. Expand in four directions. A new pixel must lie **under a part drawn later** and have master alpha of at least 225. Each part limits its own search distance. This keeps the outer silhouette intact.
3. Start with nearby source colors. Blend in additional artwork according to region and distance. Restrict the neck horizontally and sample skin on the inside of the jaw to avoid copying its ink line. Sample the adjacent cheek to repair the mouth corner under the grain of rice.
4. In the moving textures, raise near-opaque alpha values of 246 or higher to 255. Preserve softer edges. The exact reassembly check applies to the `native` crops plus residuals.

**Measure relative motion across each seam.** Two adjacent parts can move 20 pixels together without exposing any new surface. A six-pixel shift between chin and collar can reveal a missing neck contour. Pause at the worst pose and inspect both the newly visible color and the direction of the line. Then decide whether to extend the artwork or narrow the movement range.

## 4. Compute displacement in master pixels

The [part list](../example/rig.js) runs from back to front. `extend` caps the search distance, `fill` counts the pixels actually added, and [grid.js](../src/grid.js) supplies the mesh spacing independently.

| Draw ID | Part | Constraint in this pose |
| --- | --- | --- |
| 00 | Whale tail | Rotates around (1565, 2035). The tip has more freedom than the root. |
| 01–02 | Left and right back hair | Roots follow the head. The tips sway separately and move less where they touch the body. |
| 03–04 | Neck and outfit | The upper neck follows the head. Its base stays with the collar. Breathing fades toward the waist. |
| 05–06 | Fins and hair ties | Each pivots around its own attachment point. |
| 07 | Face and features | Uses the head frame plus small local jaw and cheek offsets. |
| 08–10 | Fringe and side locks | Roots follow the head. The ends lag, with stronger body constraints near the shoulders. |
| 11–12 | Headband and cowlick | The band follows the head. The cowlick also rotates around its root. |
| 13 | Rice, bowl and hands | One mesh keeps the grip stable by giving the bowl and fingers the same local displacement. |
| 14 | Grain of rice | Follows the head and cheek, draws last and stays outside the mouth sampling pass. |

The [vertex shader](../src/head.vert.js) maps each normalized crop coordinate back to a position on the master. `relief` approximates the depth of the skull, nose and chin with local bumps. `project` applies yaw, pitch, roll and a small perspective adjustment around (1053, 689). The nose sits farther forward than the ear, so a small turn produces visible parallax. Depth affects displacement. Draw order determines occlusion.

```glsl
// p is in master pixels. These numbers belong to this drawing.
vec2 p = rect.xy + rect.zw * grid;
float w = 1.0 - smoothstep(711.0, 827.0, p.y);
vec2 neck = mix(body, root + project(p, 26.0), w);
```

At the top of the neck, `w` is near 1. It falls to 0 toward the collar, which continues to follow the body. A neck that rigidly follows the face pulls the shoulder along with the chin. A neck fixed entirely to the clothes leaves a gap when the character looks up.

Mesh spacing is measured in the original crop. The rice grain uses a three-pixel step, the face five, the neck six and the outfit fifteen. The 139,232 triangles include transparent areas of the crop rectangles. Zooming changes projection and buffer dimensions while keeping the authored pivots fixed.

## 5. Keeping the eyelids and lips on the face

The vertex stage passes the undeformed coordinate `rest` to the [fragment shader](../src/head.frag). As the face moves, each fragment still knows where to sample the drawing. Two 512 × 400 detail textures share an origin at (800, 450). One contains the original face and the other contains the closed eyes and open mouth.

- **Eyes.** Each eye has its own center and slope. Compute the upper and lower lid arcs in that local frame. Move the lashes down as the eye closes, reduce gaze displacement and blend in the aligned closed-eye line near full closure. Preserve contact shadows under the brows and bangs.
- **Lips.** Measure `k` along the original smile. Multiplying the opening by `4k(1-k)` brings it to zero at both corners. `jaw` opens the mouth, `round` narrows and deepens it, and `spread` widens it. Anchor the right corner near the grain of rice. Clear the old lip line locally before sampling the mouth interior.
- **Foreground.** Only face mesh 07 receives the eye and mouth operations. The rice grain has separate pixels and geometry. Mesh 14 draws last, so opening the mouth cannot stretch it. The fringe is independent as well.
- **Edges.** R1 uploads premultiplied alpha and blends with `ONE, ONE_MINUS_SRC_ALPHA`. For local color edits, recover RGB first and multiply by alpha again afterward. The inspector uses its own diagnostic fragment shader to display reduced coverage masks.

## 6. Adapting the method to another character

Choose a final painting and measure its pivots, contours, occlusions, eyes and mouth. Verify static reassembly first. Test each rotation axis separately before adding gaze, partial blinks, partial mouth openings, accessories and scripted actions. On a new outfit, recheck the collar, cuffs and any held props. Large turns need artwork for the surfaces they reveal.

You can reuse the ownership model, occlusion-aware fill, grid generation, motion channels and tests. The paths and color thresholds in `split.cjs`, pivots in `head.vert.js`, sampling regions in `head.frag` and cameras in `player.js` all need calibration for the new illustration.
