# assets: renders, cutouts, photos, icons

part of `design`.

## where images come from

| source | good for | notes |
|---|---|---|
| an image generation tool, a strong photoreal model | product renders with transparency, 3d mascot renders, direction mockups | log the credits before and after, every time |
| a fast image model | wallpapers, glows, backgrounds | cheap, a few credits |
| a pro model at 2k | people and animals true to life | simple short prompts work best |
| upscale and background removal | taking a phone photo up to 2880 wide | |
| a chat assistant's image tool | single objects, cutouts | transparent png comes with a halo, needs the alpha route |
| renders on white | small card objects, og images | the multiply route |
| local screenshots of the real app | product shots | run the app on public sample data. never screenshot real personal folders |

generated product photos are stand ins, never shipped as someone's real work. the owner's uploads may hold a moodboard: check before inventing a mood.

## cutouts, two routes

- **white ground (multiply):** bbox of anything under 236, near white to 255, webp at 720 and 360, `mix-blend-mode: multiply` so the white goes and the shadow stays.
- **colored ground or halo (alpha):** a headless chromium canvas when there is no image library. harden alpha (`(a-0.4)/0.6` soft subjects like clouds, `(a-0.45)/0.55` hard), pull soft edge pixels toward the subject color, crop, webp at two widths.
- a subject on two different grounds: flood from the border by chroma distance, numbers per render.
- png to svg path without potrace: a small png decoder plus moore contour tracing.
- a black ground under `mix-blend-mode: screen` is exactly `#000000`, re-measured after any re-encode.
- overlays placed on a picture (a screen in a device, a seat on a hill) are re-measured by pixel for every new render.

## baked over live

- a sky or background as two baked webp layers from an svg, the lit one drifting by css, beat a live shader ([motion.md](motion.md#shaders-and-webgpu-accent-only)).
- halftone baked in a headless canvas, cells per size so neither moires.
- grain: inline svg feTurbulence 0.8, two octaves, tiled 200px, about 3 percent, pointer events none: paper, never dirty.

## sizes

- an image leaving the page (a readme, a social card) brings its own background, checked at the size it shows.
- two widths of every raster (`hero.webp` 1774 and `hero-900.webp`, `-360` for card art).
- the hero preloaded with `fetchpriority`; preloading tall decorative layers measured useless.

## photos and people

photos with other people in them stay unused unless they agreed. personal data about other people stays out of anything shared.
