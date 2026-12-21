# brand.md, the contract

part of `design`. the one file every builder reads and every screen is checked against: literal values a script can find, their tokens, who said yes.

## the shape

**the shape is [brand-example.md](brand-example.md):** its header lines, every heading and every table's columns, exactly. write the file fresh from those headings and columns, never by editing a copy: a leftover example value under `## allow` or `## proposed` is a silent allow. grep the result for truewheel and the example's hexes before the first check. the tools read `status:`, `tokens:`, the tables, `## allow`, `## proposed`, `## sources` and `## components`; the rest is for people and the reviewer. a section you cannot fill yet stays, empty.

- **where:** the project root, or the private notes (`.claude/brand.md`, the brain's `projects/<repo>/brand.md`) when the user keeps notes out of a shared repo. a brand doc in another shape (a prose `BRAND.md`, a pdf) stays, the contract goes beside it, linked both ways (`.claude/brand.md` when a case-insensitive disk collides the names).
- **status:** `draft` (the owner has not read it), `confirmed <date>`, or `default, not chosen` (the neutral starter; `ref-check.mjs --ship` fails it).
- **tokens:** the token files in code, comma separated, or `none`.
- **every table value is a literal:** a hex, `rgb()`, `rgba()`, `oklch()` (tailwind v4, shadcn), a font family, a px or rem. no `clamp()`, no "see above": fluid sizes live in code, the table holds the largest. shadcn on tailwind v3 stores bare channels (`--primary: 222.2 47.4% 11.2%`): write `hsl(222.2 47.4% 11.2%)`.
- **one color vocabulary:** ground, surface, ink, muted ink, accent, accent ink, error, hairline. more roles only with a job (a data series, a warning).
- **dark:** a dark column filled in, or `none` in every dark cell when there is no dark mode.
- **inferred lines:** an essence, voice or do line the code cannot give says `(my pick)` or `(inferred)` until the owner reads it.
- **components, the kit:** a row per element the product ships (button, field, select, switch, segmented, chip, menu, dialog, toast, card, empty and error state, skeleton, nav): the import, the file, `from` (that file, or the `## sources` surface it was copied from), the look in one line. a screen built only from these rows is on brand by construction. no kit yet: each element gets its row as the first screen ships it, copied from the ref. a new element says `proposed` in its recipe until the owner's yes. once there is a kit, the project's linter holds it ([audit.md](audit.md#the-lint)).
- **two surfaces** (a marketing site and an app) with separate token sets: one `brand.md` each, or one table per surface under each heading, saying which tokens a surface lacks.

## finding the brand

in this order:

| where | what to read |
|---|---|
| an existing `brand.md` | root, `.claude/` or the brain |
| tokens in code | `tailwind.config.*`, `:root` custom properties in the global css, `theme.ts`, `tokens.json`, a ui kit's theme file |
| a brand doc | `BRAND.md`, `docs/brand*`, `design-system.md`, a pdf or figma export |
| the live site | `ref-read.mjs <url>`: computed styles and screenshots |
| their other products | another app or site of theirs. ask if you know of none |
| the logo | svg or png in `public/`, `assets/`, the favicon |
| the element kit | `components/ui`, a design system package: grep for the button every screen imports |

no `brand.md` yet means one of three states:

1. **in code:** extract it, below. screens that disagree (several button recipes, a dozen radii): [audit.md](audit.md) first.
2. **only in a doc, figma or a live site:** values off the site's computed styles or the doc; figma you cannot open, an export or screenshots, every value inferred. then tokens in code before the first screen.
3. **none:** the five questions and three looks, below.

## filling it from what exists

1. each value notes where it came from (file:line or url). every token mapped to a role; one with none is reported unused, never quietly kept. a shadcn `globals.css` is a token file whose first change checks every token: map what it ships (card, popover, muted, border, ring, chart, sidebar) on day one, or list the unused under `## allow`. stock tailwind or an unthemed kit: its class keys go in the token column (`blue-600`, `rounded-lg`, `shadow-xs`).
2. every contrast cell a measured ratio, muted ink and type on the accent first.
3. voice: real strings off the live product, not a description.
4. `## do and don't`: only the owner's words, verbatim. empty beats invented.
5. `draft` until the owner reads it.

a font licensed to one project is not reusable in another: check before copying a face.

## no brand: five questions

one message, all five:

1. what does it do, and for whom?
2. three words for how it should feel.
3. what your users use today, or your closest competitors. and one product you admire, and why.
4. one you do not want to look like.
5. light or dark?

then:

1. **read the real products** named in 3 and 4, a `## sources` row each (4 is what to avoid). "just go" or no answer skips the questions, not the refs or looks: search the category, read two or three, ask again after the first reaction.
2. **three live looks on one real screen,** swapped by a segmented control, never a swatch page. each copies one read product or user pic, named on its option ("like <product>"), a full set (ground, ink, accent, face, radius). the neutral starter in [tokens.md](tokens.md) only when no browser opens anything.
   - the looks live in one `looks.*` file, skipped by the brand check until the pick: keep it out of a hand passed file list. after the pick, the winner goes into the token file and `brand.md`, the losers and `looks.*` are deleted.
3. **the structure stays real:** the screen under the looks copies the read product's layout.
4. **the pick goes into `brand.md`,** `confirmed <date>`, their words under `## do and don't`.
5. **optional, a brand kit:** one page with the brand on a landing hero, a dense list and a form, checked at a phone and a laptop width, before any repo change: one page to read instead of a diff.

twenty literal lines the owner picked beat a book nobody read.

## gaps, drift and allow

none of them is a way to get the check green.

- **a gap,** a value the brand lacks (a hover, a warning, a second radius): derive it from the nearest token (a hover a step darker than the accent, a warning from the error hue), add a `## proposed` row (role, token, value, why, when asked), flag it in your report. it moves into its table on the owner's yes.
- **drift,** a brand check hit ([verify.md](verify.md#the-brand-check)), token files included: ask once whether the code or `brand.md` is right, fix the loser, log a `## changes` line (date, value, which side won, who said so).
- **allowed on purpose:** a literal the brand accepts wherever it shows (a payment widget's color) goes under `## allow` with why: third party literals only, never a look that lost. one line of someone else's brand (an embed, a map tile) gets `brand-check-ignore` on it or the line above.
- **decided, not built:** the new value goes in the table, the old one under `## allow` with `until <what replaces it>`, leaving when the code catches up.
- **how sure:** a `## do and don't` line is `(ruled)` when the owner decided it, `(shipped)` when it only describes the code, `(open)` when undecided (build on the default, ask before relying on it).
