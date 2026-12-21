# motion

part of `design`.

## the line

- no appear on scroll unless the brand says so. a fade and 12px rise per element reads as template motion, and after any jump (an anchor, the back button, a fling) the page shows most of the screen at opacity 0. content that waits for a scroll is content people do not see.
- allowed: motion tied to scroll position, eased, the resting picture always whole, scrolling back plays it back. never content hidden until a scroll, never a one shot.

## scrubbed scroll, the recipe

- `measure(rect, vh)` returns the css variables an element wants. the css decides what they move.
- one passive listener and one rAF loop for the page. values glide `0.2` of the way per frame, so wheel steps of 100px come out as one move. the loop stops once everything has arrived.
- elements more than a screen away are skipped.
- trap: the end state must actually be reached. a variable that ends at ~1e-10 leaves a 3d transform on at rest. snap to rest under `0.001`.
- simpler version: a hook writes `--p` 0 to 1 across the screen, blobs drift, a figure parallaxes 22px, transform only, reduced motion holds at 0.5.
- pinned motion only with a pointer, wide enough and motion allowed: `@media (min-width: 900px) and (hover: hover) and (prefers-reduced-motion: no-preference)`.

## one spring

- `spring(x, w = 17, z = 0.55)`: a damped step response. 0.55 pops past 1 once and settles, 0.9 and up just lands.
- `inout(t, a, b)`: in on the spring at a, out on a firmer one (`w * 1.1`, `z = 1`) at b.
- `wobble(x, w = 22, z = 0.32)`: 0 at rest, for the squash when something changes.
- a mock never keeps animation state: it asks how far into the spring it is at t, so a loop, a still frame and a scrubbed frame draw the same picture.
- one rAF for every live mock, the loop time is the page clock, scrolling to a section never starts anything, off screen mocks stop drawing.

## eases and durations

- the page ease and durations are in [tokens.md](tokens.md); large (560 to 620ms) is for a layout move, never a reveal.
- the sliding pill: `0.5s cubic-bezier(.32,.72,0,1)`.

## ambient and pointer

- on its own, only: a background drifting slowly one way (a css transform on a baked layer, stopped by reduced motion), a blink, one intro on load (text rises, a product shot settles).
- hover and press answer the pointer, hover only on hover devices, press `scale(.97)` on pointer down.
- loops stop off screen and in a hidden tab. transform and opacity only.

## reduced motion, flat

- transforms off, opacity 1, animation and transition durations 0.001ms site wide, smooth scroll off.
- mocks draw a still frame, an intro starts at its end, steps show each still and move only on click.
- color changes that carry state stay.

## traps

- a WAAPI `oncancel` race can flash one frame. record every frame's rect under real wheel input and count flashes, jerks and frames off screen.
- a smooth `scrollTo` can be dropped halfway on ios webkit. a "see it work" jump is a rAF glide cancelled by touch, wheel or key.

## shaders and webgpu, accent only

- a shader decorates a page, never is the page. a full page live shader lost to a baked image with a css drift: calmer, free on a phone. ask first: would a baked image look as good?
- the library's api from its docs or examples, never memory.
- the brand's colors hold on the gpu: no extra hue because the noise looked nice.
- motion needs a reason. nothing that moves blocks reading; text over it wins the contrast.
- before it goes out: degrades without webgpu (a black canvas is not degrading, a baked image is), stops in a hidden tab, respects reduced motion, compared side by side with a baked still on a real phone. headless webgpu needs `--enable-unsafe-webgpu`; how it looks goes in the hand test as unseen.
