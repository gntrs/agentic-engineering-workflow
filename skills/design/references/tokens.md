# tokens

part of `design`. copy a whole set, do not mix sets. a project that ships tokens keeps them: read them from the code into `brand.md`. this file gives the shape every set should have and a neutral starter for a project with none.

## the shape of a set

| role or token | what it holds |
|---|---|
| ground | the page background, plus one or two sunk steps if needed |
| surface | cards, sheets, inputs, one step off the ground |
| ink | text you read |
| muted ink | meta and captions, still 4.5:1 or more on every fill it sits on, the selected row and the bad field included. a disabled step below it is never for text you must read |
| accent | one flat value, rationed |
| accent ink | text on an accent fill, by measured contrast |
| accent hover, accent pressed | the accent's two states, each a step the eye can see |
| accent text | the accent as type: a link, the label of a selected item. 4.5:1 or more on every fill it sits on |
| accent soft | the quiet fill behind a selected row or a note |
| focus | the focus ring, 3:1 or more on ground, drawn 2 px off the control |
| error | errors only |
| error soft | the fill behind a bad field. the error still carries a border, an icon or the word |
| hairline | low alpha ink at one to three strengths, not solid greys |
| sans | one face for everything read |
| mono | labels and numbers only |
| type scale | display, heading, lead, body, label, as `clamp()` in code |
| space | one scale, used everywhere |
| gutter, max | page padding and max width |
| radius | one value, for the outermost box, plus a small one if needed. a box inside it is worked out: [nested corners](components.md#cards-radius-inset) |
| ease, durations | one page ease, one in-out, small, medium, large |

one brand color and no set: `/palette <hex>` works the color roles out, light and dark, under these names (`brand` and `accent-edge` come with it). its output is a proposal, the owner picks.

## the neutral starter

only when nothing real can be opened (no browser, no refs, no pics), so a "just go" still gets real looks first. copy it into `brand.md` as written, with `status: default, not chosen`, and `ref-check.mjs --ship` fails until the owner picks. the accent is ink on purpose: nobody picked a hue yet, and the first look round picks one.

```markdown
## color
| role | token | light | dark | contrast | use |
|---|---|---|---|---|---|
| ground | --ground | #ffffff | #111113 | | page background |
| surface | --surface | #f6f6f5 | #1a1a1d | | cards, sheets, inputs |
| ink | --ink | #18181b | #ededef | 17.7:1 light, 16.1:1 dark on ground | text you read |
| muted ink | --ink-muted | #67676f | #a0a0a8 | 5.6:1 light, 7.3:1 dark on ground, 4.8:1 and 5.8:1 on accent soft, its worst fill | meta, captions |
| accent | --accent | #18181b | #ededef | 17.7:1 light, 16.1:1 dark on ground | the primary button, the selected state |
| accent ink | --accent-ink | #ffffff | #111113 | 17.7:1 light, 16.1:1 dark on accent | text on an accent fill |
| accent hover | --accent-hover | #303036 | #d6d6da | accent ink on it 13.1:1 light, 13.0:1 dark | the primary button under a pointer |
| accent pressed | --accent-pressed | #46464d | #bfbfc5 | accent ink on it 9.4:1 light, 10.3:1 dark | the primary button held down |
| accent text | --accent-text | #18181b | #ededef | 17.7:1 light, 16.1:1 dark on ground | a link, with an underline since it has no hue yet |
| accent soft | --accent-soft | #eeeeec | #26262a | ink on it 15.3:1 light, 12.9:1 dark | the selected row |
| focus | --focus | #18181b | #ededef | 17.7:1 light, 16.1:1 dark on ground | the focus ring, 2 px off the control |
| error | --error | #d31e2b | #ff6b6b | 5.3:1 light, 6.8:1 dark on ground, 4.5:1 and 5.4:1 on accent soft, its worst fill | errors only |
| error soft | --error-soft | #fef1f1 | #3a1d1f | error on it 4.8:1 light, 5.5:1 dark | the fill behind a bad field |
| hairline | --hairline | rgba(24,24,27,0.12) | rgba(237,237,239,0.14) | | borders and dividers |

## type
| role | token | family | size | weight | tracking |
|---|---|---|---|---|---|
| display | --font-sans | system-ui | 56px | 700 | -0.025em |
| heading | --font-sans | system-ui | 28px | 700 | -0.02em |
| body | --font-sans | system-ui | 16px | 400 | 0em |
| label | --font-mono | ui-monospace | 12px | 500 | 0.02em |

## shape and space
| role | token | value |
|---|---|---|
| radius | --radius | 12px |
| radius small | --radius-sm | 6px |
| shadow | --shadow | none |
| spacing steps | --space-* | 4px 8px 12px 16px 24px 32px 48px 64px 96px |
| max width | --max | 1220px |
| hit area | --hit | 44px |
```

in code the families are full stacks and sizes are fluid:

| token | value |
|---|---|
| sans | `ui-sans-serif, -apple-system, 'Segoe UI', system-ui, sans-serif` |
| mono | `ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace` |
| display | `clamp(2.5rem, 7.4vw, 3.5rem)` |
| heading | `clamp(1.4rem, 3vw, 1.75rem)` |
| body | `clamp(1rem, 1.1vw, 1.06rem)`, line height 1.5 to 1.6 |
| label | `.75rem`, never under 12px on a phone |
| root size | 16px; reading pages may step to 17.5px from 1200 and 18.5px from 1600, dense app ui stays near 15px body |
| gutter | `max(clamp(16px, 4.5vw, 64px), env(safe-area-inset-left), env(safe-area-inset-right))` |
| ease | `cubic-bezier(.22,1,.36,1)`, in-out `cubic-bezier(.65,0,.35,1)` |
| durations | 180, 320, 560ms |

## type and color, the rules

- **type:** one face for everything read, one mono for small labels and numbers. display tight (-0.02 to -0.03em, line height about 1.05), body untracked, tabular nums on numbers. new work with no brand face uses the system stack. body 16 px, stepping to 17.5 and 18.5 on wide reading pages, near 15 px in dense app ui.
- **color:** one vocabulary everywhere: ground, surface, ink, muted ink, accent with its ink, states, text and soft fill, focus, error with its soft fill, hairline. a second hue needs a job (error, a data series), never a mood. the accent is rationed: the mark, the primary button, the selected state. hairlines are low alpha ink. muted ink at 4.5:1 or more, measured under the glyph ([verify.md](verify.md#contrast-measured-under-the-glyph)). charts: load the `dataviz` skill if present.

## rules that came with sets that shipped

- type on a bright accent fill is accent ink, usually dark: a mid orange with white text sat near 2.3:1, with ink near 7.8:1. measure it.
- muted ink drifts too light. one set had it at 3.3:1 and had to move to 5.3:1. check it before anything else.
- emphasis in a headline is one solid word in the accent or muted ink, never a gradient. a gradient the brand does have mixes `in oklch` (`linear-gradient(90deg in oklch, ...)`), or its middle goes grey.
- the page is the lightest thing on a light set and the darkest on a dark one. a surface is one step off it: a touch darker on light, a touch lighter on dark. `/palette` builds the same way.
- a shadow barely shows on a dark page: there the hairline is the edge of a pop up, also over a card with the same fill.
- a dark set follows the same shape, flipped. keep the same face and scale when copying type from a light page into a dark one.
- per os tuning is allowed: ios glass more opaque, android display tracking a hair looser and a cheaper blur. set a `data-os` attribute before paint.
- radius reads: small (3 to 6px) editorial, 12 to 20px app.

## OPEN, the owner decides

- serif ever. some editorial pages carry one well, app ui almost never does.
- extra accents defined in a set but unused: give them a job or delete them.
