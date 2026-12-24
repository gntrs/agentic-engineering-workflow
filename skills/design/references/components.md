# components that hold up

part of `design`: what breaks common parts and how big they must be. the look (colors, radius, blur, sizes) comes from `brand.md` and the surface's ref, never from here. build a part only when the kit or the ref has it, copied from the project's file when it exists. glisse only on request: [glass.md](glass.md).

## a glass header, when the brand or the ref has one

- links in the middle only when they fit, no nav row on phones.
- fixed, not sticky: a sticky element's backdrop is not the scrolling page in every engine, and the blur goes flat.
- no `isolation` on it: an isolated element has nothing behind it to blur.
- no transparent band above or below the pill, text would scroll through it. more opaque where blur is costly or weak.
- header at most 56px on a phone.

## glass on content

- a secondary button on a photo is real glass: white at .28, blur 10, a bright rim. a flat white pill on a photo is a hole in the page.
- ink glass works for a code block over an image.
- a product window or screenshot is never translucent, never blurred.

## segmented control with a sliding pill

- a pill slides to the active item by `translateX(calc(var(--i) * 100%))`, with the brand's ease.
- labels muted ink, ink when on. a 32px design system segment fails the phone gate as written: make the hit area 44.

## cards, radius, inset

- the brand's radius and inset, one title row and gap. cards in a row match height to under 1px.
- **a box inside a rounded box never reuses the outer radius.** both curves share one center: `inner = outer - border - padding`. outer 12, border 1, padding 4: inner 7. the same 12 inside leaves 7px at the corner where the sides have 5, and it reads as a mistake.
- **when the gap grows:** never under half the outer radius (12, 1, 9 gives 6, not 2). from a gap of about 1.25 times the outer radius it eases back, and at twice the outer radius the inner box is its own part with the full token (or its own radius, a pill stays a pill).
- **three deep:** the middle box counts from the outer one and the inner box from the middle one, never from the token again. so the middle is `.mid`, not a second `.outer`.
- the css does all of it. set `--pad` and keep the formula: a worked out `7px` is off brand to `brand-check.mjs`.

```css
.outer { --b: 1px; --pad: 4px; --gap: calc(var(--b) + var(--pad)); --r: var(--radius); --in: max(var(--r) - var(--gap), var(--r) / 2, min(var(--r), (var(--gap) - var(--r) / 2) / 1.5)); border: var(--b) solid var(--hairline); border-radius: var(--r); padding: var(--pad); }
.outer > .inner, .outer > .mid { border-radius: var(--in); }
.mid { --pad2: 4px; --gap2: calc(var(--b) + var(--pad2)); border: var(--b) solid var(--hairline); padding: var(--pad2); }
.mid > .inner { border-radius: max(var(--in) - var(--gap2), var(--in) / 2, min(var(--in), (var(--gap2) - var(--in) / 2) / 1.5)); }
```

- no shadow by default. a brand with a shadow token uses that one. the user asks for one and the brand has none: one faint layer of plain black, `2px 4px 12px rgb(0 0 0 / .08)`, under a pointer `2px 4px 16px rgb(0 0 0 / .16)`: what [apple's store cards](https://www.apple.com/store) use. darker reads as dirt.
- no full width card holding everything. separate cards read better.

## data ui: hairlines, not pills

- selected tab is an ink outline or the accent, never both. lists are rows on a hairline.
- parts of a board lose their cards: a hairline plus a label so tops line up, no shadows.
- table rows: hairlines, no zebra.
- spec rows: mono term in muted ink, sans detail in ink, hairline between.
- a row or carousel that scrolls past an edge fades out there, only on a side with more to see: `mask: linear-gradient(90deg, var(--ink) 85%, transparent)`.
- color that carries data stays (at a glance status on a dashboard is a job); color as decoration goes.

## buttons

- an icon's stroke matches the weight of the text beside it: at 16px about 1.5px beside regular, 2px beside semibold.
- primary: accent fill, accent ink text, 44px, one per screen.
- a 40px look sits inside a 44px box with padding, never a `::before` hit area: the probe cannot see it, so it fails the sweep.
- hover lifts 1px, `:active` `scale(.97)` after the hover rules so a press wins. hover inside `@media (hover: hover)`.

## it feels fast

use the ones the screen has a place for. none of them is a reason to add a part.

- **a press answers within 100ms:** the pressed look or "Saving" at once, "Saved" only when the server says so.
- **the result shows before the server agrees** (a sent message, a like) only when the app can put it back. a failure puts it back as it was, keeps what was typed and says why. never for money, a delete or a booking.
- **first load:** a skeleton in the shape and size of what comes, so nothing jumps. not for a wait too short to see.
- **a long wait says how long:** a bar with the time left when it is known, the step it is on when it is not. never a made up number.
- **a search across many sources shows the work:** "12 of 40 airlines", results as they land. real counts only, never a delay added to look busy.
- **a field takes what people type:** spaces, dashes, brackets, a pasted country code. format it for them, never an error about format the code could fix.
- **errors sit by the field, when they leave it,** not on the first key. submit checks them all again and goes to the first wrong one. they say what is missing ("missing a dot") and go the moment it is right.
- **show, do not make them remember:** an empty search opens on their recent ones, with a way to clear them.
- **the few common actions first, the rest behind "More".** never hide the one they came for, or a delete's warning.
- **a default already picked,** the one most people want. never a paid extra or a consent. "most popular" only when it is true.

## an agent's face

- only when the user asks for a character: [visi](https://github.com/joshkim456/visi) (`visi-react`, mit, react and webgl) gives an ai agent an animated face whose feeling the model picks.
