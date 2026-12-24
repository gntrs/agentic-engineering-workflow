# micro-interactions

part of `design`. twenty three small answers to a pointer, a key or a choice.

- **offer, never add.** the work comes first, without them. then ask once, up to three that fit, each with its place: "i can add to sent on the invite button, tab pill glide on the plans. want any?" nobody there to answer, or a /bbq: the offer goes in the recap. in a message with a /preship block a bare yes is for the block, and a small motion goes in only by its name.
- **in only on a yes to that one,** or when the user or `brand.md` names it first. no answer is a no, and a no is not asked again. then the same one everywhere it fits.
- **a loud one is offered only where its row says it fits,** one at most, and called loud. "make it pop" is a reason to offer, not a yes.
- **a product that already has one is left alone,** and the brand's own motion wins over all of them.
- nothing pushes a neighbor: what grows has its room reserved, only an error line may take new room. the label stays readable in every frame.
- a few run past the 300ms of small ui, since their motion is the message. the rest is [motion.md](motion.md#when-to-move-when-not).

pick from the table, then print that one recipe with its rule, never the whole file:

`awk 'NR<4; /^## /{p=0} /^## to sent/{p=1} p' ~/.claude/skills/design/references/micro-state.md`

| name | what it does | where it fits |
|---|---|---|
| **hover, [micro-hover.md](micro-hover.md)** | | |
| arrow relay | one arrow exits its box while another enters | a link to another page |
| letter roll | the word trades places with a copy of itself, letter after letter | one short link |
| square fill | the tile behind the icon spreads until it is the button | the primary button |
| lift and tilt | rises 2px and points its arrow up and out | a link that leaves the site |
| brackets | corner marks settle around the edge | an outlined, square look |
| pen underline | underlined from the left, cleared to the right | nav and footer links |
| **state, [micro-state.md](micro-state.md)** | | |
| to sent | shrinks to a short "Sent" once the server agrees | an invite, a message, a sign up |
| hold to confirm | a press has to last, letting go takes it back | a rare, costly action |
| button to progress | the label makes way for a thin bar, then returns | an export, an upload |
| toggle squash | the knob goes long on the way over | a setting that saves at once |
| selection hop | a frame moves to the pick, its label bounces once | two to five sizes or plans |
| tab pill glide | one edge sets off first, the other follows | two to five views |
| plus to cross | an eighth of a turn makes the plus a close | a question that opens |
| origin-aware menu | opens from the button that was pressed | a menu on a button |
| search expand | a 44px icon that widens to a field on focus | a header short on room |
| skeleton handoff | the loading sheen wipes in what arrived | a card that is slow to load |
| rolling digits | only the digits that changed move | a count or a whole total |
| **loud, [micro-loud.md](micro-loud.md)** | | |
| tracing line | a stroke runs once round the edge | one call to action |
| cursor ring | a circle follows the pointer and widens over the control | a portfolio, a launch page |
| magnetic button | shifts a quarter of the way to a near pointer | one hero button |
| velocity tilt | the number over the knob tips with the speed of the drag | a playful slider |
| liquid heart | color rises inside the outline with a wave on top | one like button |
| arc to bag | a copy of the picture is thrown into the bag | a shop, on add to bag |

super rare, no recipe here, only when the user says the name: 3d tilt, confetti burst, gooey plus, card stack, avatar group, shimmer text, error shake, text reveal, checkbox that draws itself, a card that grows into its page. build it small, on the rules above.

## shared, once

`btn` is the kit's own button (inline flex, 44px high, 20px side padding, its radius) and a recipe's css goes after the kit's. colors are [tokens.md](tokens.md) names. swap the icons for the project's set. each js block is its own module and wires every copy on the page; a second copy needs its own `id` and radio `name`. `--on` goes 0 to 1 on hover or focus, and a recipe multiplies by it.

six own their fill, so the kit's hover color cannot swallow the label: square fill, brackets, to sent, hold to confirm, button to progress, tracing line.

```css
:root { --t: 240ms cubic-bezier(.22,1,.36,1); }
.mi { --on: 0; --off: calc(1 - var(--on)); position: relative; }
.mi:focus-visible { --on: 1; }
@media (hover: hover) { .mi:hover { --on: 1; } }
@media (prefers-reduced-motion: reduce) {
  *, ::before, ::after { transition-duration: .001ms !important; transition-delay: 0s !important; animation-duration: .001ms !important; animation-iteration-count: 1 !important; }
}
.ic { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
.said { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } /* for screen readers */
.said[data-bad] { position: static; display: block; width: auto; height: auto; margin-top: 8px; clip-path: none; color: var(--error); } /* a failure is seen too */
```

```html
<svg display="none">
  <symbol id="arr" viewBox="0 0 16 16"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5"/></symbol>
  <symbol id="ok" viewBox="0 0 16 16"><path d="m3 8.5 3.2 3.2L13 5"/></symbol>
  <symbol id="find" viewBox="0 0 16 16"><path d="M11 7A4 4 0 1 1 3 7a4 4 0 0 1 8 0Zm-1.2 2.8L13.5 13.5"/></symbol>
</svg>
```

the ideas come from public posts, the words and the code are ours: motion [1](https://www.instagram.com/reel/DhLe7ZJpwJT/), [2](https://www.instagram.com/reel/Dg_YniKNg2k/), [3](https://www.instagram.com/reel/DgQVS1SR235/), [4](https://www.instagram.com/reel/Dg0WMxQxsHx/), [5](https://www.instagram.com/reel/DgtLoz2p3c7/), craft lines [6](https://www.instagram.com/reel/DfxOhZmyLXz/), [7](https://www.instagram.com/reel/Dg5UGwhymZ4/), the nested corner [8](https://www.instagram.com/p/DgVq7kDSK1N/), what makes an app feel fast [9](https://www.instagram.com/reel/DhUZ49IRRj7/).
