# liquid glass, on request only

part of `design`. [glisse](https://github.com/0kzh/glisse) (MIT, react 18 or later) is Apple's liquid glass for the web: `Button`, `Switch`, `Slider`, `SegmentedControl`, `TabBar`, `Menu`, `SearchField`, `Input` and a plain `Glass` surface. live examples: [glisse.kelvinzhang.ca](https://glisse.kelvinzhang.ca).

## only when the user asks

- only when the user names it or asks for liquid glass, on a surface they name: never suggested, never one of the three looks. the brand's kit stays the kit everywhere else.
- not react 18 or later: say so and stop. no port, no react added, no copied css.
- someone else's finished design: as shipped, no restyled internals or overridden classes. the only changes are its own levers (below), each with the user's yes.

## install

- pin the exact version (`npm install glisse@0.5.0`, or pnpm, yarn, bun) and write it in the kit row: it is young and releases often.
- its styles are injected by js, so a server rendered page (next.js, remix) paints the controls unstyled until hydration: `import "glisse/styles.css"` in the root layout. the components already carry `"use client"`.

## in brand.md

a `## components` row per component used, scoped to its surface, beside the brand's own row for that element:

| element | use | where | from | recipe |
|---|---|---|---|---|
| switch (glisse 0.5.0) | `import { Switch } from "glisse"` | <the project file holding its 44 px label> | glisse | only on <surface>, asked <date>: "<their words>". glisse colors on: #34c759 |

- `from` is the glisse `## sources` row, not `node_modules/glisse`: a fresh clone or a ci run before install has none.
- the sources row: `ref-read.mjs https://glisse.kelvinzhang.ca --surface glisse`, evidence for the components' look only, not the docs site's brand. the surface still copies its structure from a real product.

## what the brand check cannot see

its colors live in `node_modules`, so `brand-check.mjs` stays at 0 hits while they paint the screen: `Button variant="filled"` #0088ff, a switch on #34c759, destructive #ff383c. dark mode follows `prefers-color-scheme` or `[data-theme]` on `<html>`, not a `.dark` class, so a light only page on a phone set to dark gets dark grey glass with white labels. write the colors into the recipe so the reviewer sees them. the levers, each only with the user's yes:

- `data-theme` on `<html>`: `light` when the brand has no dark mode, else in step with the app's theme.
- `--lg-fill`, `--lg-on` and the `tint` prop, set to brand tokens.

## hit areas, measured

the probe measures the control's own box plus a `<label>` tied to it, never a padded `div`.

| part | size | passes on a phone with |
|---|---|---|
| Switch | 60x25 | a `<label>` padded to 44 px around it (a tap on the padding toggles it) |
| Button, Slider, SearchField, Input | 40 tall | a `<label>` padded to 44 px |
| Menu trigger | 40x40 | a `<label>` padded to 44 px |
| SegmentedControl, TabBar tabs | 32 tall | `style={{ "--lg-tab-height": "44px" }}`, its own lever, with the user's yes |
| TabBar with icons | 10 px labels | cannot pass the 12 px floor |
| Menu items, the Input clear button | 32 px | cannot pass |

the last two fail on a phone whatever wins: the user picks, that part left out on phones or not used.

## browsers and the hand test

- the refraction of the page behind the glass runs in chromium only; safari and firefox get a frosted blur. the thumbs and tab lens bend their own content everywhere, and `data-glisse-backdrop` content bends in webkit too, on the cpu (slow on big areas).
- every iphone browser is webkit, so a phone review shows the frost, not the bend: the hand test says so.
- text on the glass: contrast measured over the real background.
- `prefers-reduced-motion`: the springs snap and the menu fades. check it once and list what still moves in the hand test.
