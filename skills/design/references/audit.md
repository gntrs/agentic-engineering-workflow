# audit: turning an inconsistent app into one system

part of `design`, for an app whose screens disagree (five button recipes, twenty radii, greys drifting warm and cool), where a new brand on top is one more layer nobody follows. count, decide once, then build the foundation in an order that cannot break anything.

## 1. count what is there

`node ~/.claude/tools/brand-check.mjs --audit [brand.md] <src folder> > audit.txt`, summary lines at the end first. then by reading the code: every place a button, field, caps label, status pill, selected state, card and empty state is drawn, a row per recipe with `file:line`. "40 primary buttons in 22 recipes" makes a kit obvious. contrast from the pixels under real text.

## 2. name the causes, not the symptoms

three or four causes behind many findings ("small text is too light", "nothing is on a scale", "every screen rebuilds its own button"): 200 findings decide nothing. plus what is good and must survive.

## 3. propose a closed set, with the cost

per cause one proposal (a token set, a scale, a component), the old to new map ("14.5 snaps to 14, 19 to 20") and the call sites each change touches. the owner answers numbered decisions in one sitting, each into `brand.md` as `(ruled)`, dated.

## 4. build the foundation, cheapest risk first

1. changes that move no pixel: rename to tokens, delete dead values.
2. text roles: which grey is body, which is meta, which is never text (placeholder, disabled, a chevron).
3. the type ramp, snapped.
4. one component per primitive: the button, the caps label, the status pill, the selected state. after this a hand-rolled copy is drift.
5. spacing, radius, elevation.

each step lands on its own, brand check clean and swept. a decided value the code does not ship yet: [decided, not built](brand.md#gaps-drift-and-allow).

## 5. write it down twice, keep it in step

`brand.md` for agents and the check, a page for people if the team wants one ([the brand kit](brand.md#no-brand-five-questions)). when they disagree the owner says which is right, logged under `## changes`. a token change changes `brand.md` in the same commit.

## 6. count again after every round

a round that fixes three findings can add seven: rerun `--audit` and compare. the numbers only go down.

## the lint

once the kit exists, this is a standard step: `brand-check.mjs` checks values, the project's linter or a test holds the parts:

- one kit only: a raw `<button>`, `<input>` or `<select>` outside the kit folder fails.
- a text color role that is never text (the faintest grey used as `color:`) fails.
- a closed type ramp: font sizes and weights only from the set.
- banned utility classes where the theme means something else.
- every `var(--x)` resolves to something declared.
- one primitive only: a caps label drawn by hand (uppercase plus tracking) fails outside its component.
- every allowlist entry names the file, the exact line and why, and a stale entry fails.

the test fails on a planted case first, the way `--self-test` does.
