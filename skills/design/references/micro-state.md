# micro-interactions: state

part of `design`. offered, never added on your own: only the one the user said yes to or `brand.md` names, the same one everywhere. the index and the shared block every recipe needs: [micro.md](micro.md).

## to sent

only after the server said yes. on an error the label stays and the reason shows under it, read out too. `--w` is the width of the short button.

```html
<button class="btn sent" type="button"><span>Send invite</span><span><svg class="ic" aria-hidden="true"><use href="#ok"/></svg>Sent</span></button><span class="said" role="status"></span>
```

```css
.sent { --on: 0; --off: calc(1 - var(--on)); --w: 92px; position: relative; isolation: isolate; min-width: var(--w); justify-content: center; }
.btn.sent:is(*, :hover) { background: none; color: var(--accent-ink); }
.sent[data-done] { --on: 1; }
.sent::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--accent);
  clip-path: inset(0 calc(var(--on) * (100% - var(--w))) 0 0 round var(--radius)); transition: clip-path var(--t); }
.sent span { opacity: var(--off); transform: translateY(calc(var(--on) * -8px)); transition: opacity 100ms, transform 100ms, visibility 100ms; }
.sent span + span { position: absolute; inset: 0 auto 0 0; width: var(--w); display: flex; align-items: center; justify-content: center; gap: 6px; border-radius: var(--radius);
  opacity: var(--on); transform: translateY(calc(var(--off) * 8px)); transition: opacity var(--t) 40ms, transform var(--t) 40ms; }
.sent:not([data-done]) span + span, .sent[data-done] span:first-child { visibility: hidden; }
.sent[data-done]:focus-visible { outline: none; }
.sent[data-done]:focus-visible span + span { outline: 2px solid var(--focus); outline-offset: 2px; }
```

```js
const send = async b => {}; // your request, it throws when it fails
for (const b of document.querySelectorAll('.sent')) {
  const said = b.nextElementSibling;
  const say = (text, bad) => { said.textContent = text; said.toggleAttribute('data-bad', bad); };
  b.addEventListener('click', async () => {
    if (b.ariaDisabled === 'true') return;
    b.ariaDisabled = 'true';
    say('', false);
    try {
      await send(b);
      b.dataset.done = '';
      say('Sent', false);
    } catch { b.ariaDisabled = 'false'; say('Not sent. Try again.', true); } // or your reason
  });
}
```

## hold to confirm

it slows a slip down, it is not the safety: undo stays, and a delete that cannot be undone still asks in words. enter or space can be held too. a press that is too short says to keep holding, on the button and out loud. a click from a screen reader or a switch cannot hold, so it asks instead. reduced motion fills in four steps.

```html
<button class="btn hold" type="button"><span>Hold to remove</span><span aria-hidden="true">Hold to remove</span></button><span class="said" role="status"></span>
```

```css
.hold { position: relative; overflow: clip; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.btn.hold:is(*, :hover) { background: var(--error-soft); color: var(--error); }
.hold > span { flex: 1; text-align: center; }
.hold > span + span { position: absolute; inset: 0; display: grid; place-items: center; background: var(--error); color: var(--ground); clip-path: inset(0 100% 0 0); }
```

```js
const ask = b => confirm('Remove this file?'); // your dialog
const act = b => {}; // your delete, with an undo
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
for (const b of document.querySelectorAll('.hold')) {
  const [label, fill] = b.children, said = b.nextElementSibling, word = label.textContent;
  const run = fill.animate({ clipPath: ['inset(0 100% 0 0)', 'inset(0)'] }, { duration: 1200, fill: 'both', easing: calm ? 'steps(4)' : 'linear' });
  run.pause();
  let done = false, timer;
  const show = (text, out) => {
    b.style.minWidth = getComputedStyle(b).width; // a shorter word moves nothing
    label.textContent = fill.textContent = text;
    said.textContent = out;
  };
  const hint = () => { show('Keep holding', 'Keep holding to remove'); clearTimeout(timer); timer = setTimeout(show, 1600, word, ''); };
  const finish = () => { done = true; clearTimeout(timer); run.finish(); act(b); show('Removed', 'Removed'); b.ariaDisabled = 'true'; };
  const go = rate => {
    if (done) return;
    if (rate < 0 && !run.currentTime) return run.pause();
    run.playbackRate = rate;
    run.play();
  };
  run.onfinish = () => { if (!done && run.playbackRate > 0) finish(); };
  b.addEventListener('pointerdown', e => e.button === 0 && go(1));
  for (const t of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) b.addEventListener(t, () => go(-4));
  const key = e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (done || e.repeat) return;
    if (e.type === 'keydown') go(1);
    else if (run.playState === 'running') { go(-4); hint(); }
  };
  b.addEventListener('keydown', key);
  b.addEventListener('keyup', key);
  b.addEventListener('click', e => {
    if (done) return;
    if (e.detail) hint(); // a short press
    else if (ask(b)) { run.playbackRate = 1; finish(); }
  });
}
```

## button to progress

the wrapper keeps the bar's width from the start, and the button sits at its left edge. only with real progress: no number to show means a plain loading state. a failure is written in the free room beside the button.

```html
<div class="load"><button class="btn" type="button">Export</button><span role="progressbar" aria-label="Export"></span><span class="said" role="status"></span></div>
```

```css
.load { --w: 128px; --p: 0; position: relative; isolation: isolate; display: inline-grid; justify-items: start; width: 240px; }
.load::before, .load::after { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--accent);
  clip-path: inset(0 calc(100% - var(--w)) 0 0 round var(--radius)); transition: clip-path var(--t), background-color var(--t); }
.load[data-run]::before { background: var(--hairline); clip-path: inset(20px 0 round 2px); }
.load[data-run]::after { clip-path: inset(20px calc(100% - var(--p) * 100%) 20px 0 round 2px); transition: clip-path calc(min(var(--p), .1) * 2s) linear; } /* 0s at the start */
.load .btn { width: var(--w); justify-content: center; transition: opacity var(--t); }
.load .btn:is(*, :hover) { background: none; color: var(--accent-ink); }
.load[data-run] .btn { opacity: 0; transition-duration: 80ms; }
.load [role=progressbar] { position: absolute; inset: auto 0 0; text-align: right; font-size: 12px; line-height: 1; color: var(--ink-muted); font-variant-numeric: tabular-nums; visibility: hidden; }
.load[data-run] [role=progressbar] { visibility: visible; }
.load .said[data-bad] { position: absolute; inset: 0 0 0 calc(var(--w) + 12px); display: grid; align-items: center; margin: 0; font-size: 14px; line-height: 20px; }
```

```js
const work = async step => { for (let p = 0; p <= 10; p++) { step(p / 10); await new Promise(r => setTimeout(r, 120)); } }; // yours: it calls step with 0 to 1
for (const box of document.querySelectorAll('.load')) {
  const [b, bar, said] = box.children;
  const step = p => {
    box.style.setProperty('--p', p);
    bar.ariaValueNow = Math.round(p * 100);
    bar.textContent = `${bar.ariaValueNow}%`;
  };
  const say = (text, bad) => { said.textContent = text; said.toggleAttribute('data-bad', bad); };
  b.addEventListener('click', async () => {
    if ('run' in box.dataset) return;
    step(0); // a second try starts from nothing
    say('', false);
    box.dataset.run = '';
    try {
      await work(step);
      b.textContent = 'Download'; // and give it its new job
      say('Export ready', false);
    } catch { say('Export failed', true); } // or your reason, in two short lines
    delete box.dataset.run;
  });
}
```

## toggle squash

```html
<label class="setting">Email me <input class="squash" type="checkbox" role="switch"></label>
```

```css
@property --l { syntax: "<length-percentage>"; inherits: false; initial-value: 0px; }
@property --r { syntax: "<length-percentage>"; inherits: false; initial-value: 0px; }
.setting { display: inline-flex; align-items: center; gap: 12px; min-height: 44px; }
.squash { appearance: none; position: relative; flex: none; width: 52px; height: 32px; margin: 0; border-radius: 999px; background: var(--ink-muted); transition: background-color var(--t); }
.squash:checked { background: var(--accent); }
.squash::before { content: ""; position: absolute; inset: 0; background: var(--ground); --l: 3px; --r: 23px;
  clip-path: inset(3px var(--r) 3px var(--l) round 13px); transition: --l 140ms ease-out, --r 290ms cubic-bezier(.3,0,.2,1); }
.squash:checked::before { --l: 23px; --r: 3px; transition: --r 140ms ease-out, --l 290ms cubic-bezier(.3,0,.2,1); }
```

## selection hop

the frame is [the sliding pill](components.md#segmented-control-with-a-sliding-pill). the hop is a 1px move whose ease overshoots about nine times, so nothing plays on load. `--n` is how many, and each option after the first has its own `--i` line. widen `--cell` for longer words; what then no longer fits a phone is a list.

```html
<div class="hop" role="radiogroup" aria-label="Size" style="--n: 3">
  <label><input type="radio" name="size" checked><b>S</b></label>
  <label><input type="radio" name="size"><b>M</b></label>
  <label><input type="radio" name="size"><b>L</b></label>
</div>
```

```css
.hop { --i: 0; position: relative; isolation: isolate; display: inline-grid; max-width: 100%; grid-template-columns: repeat(var(--n), minmax(0, var(--cell, 72px))); }
.hop:has(label:nth-child(2) :checked) { --i: 1; }
.hop:has(label:nth-child(3) :checked) { --i: 2; }
.hop:has(label:nth-child(4) :checked) { --i: 3; }
.hop:has(label:nth-child(5) :checked) { --i: 4; }
.hop::before { content: ""; position: absolute; inset: 0 auto 0 0; z-index: -1; box-sizing: border-box; width: calc(100% / var(--n)); border: 2px solid var(--ink); border-radius: var(--radius); transform: translateX(calc(var(--i) * 100%)); transition: transform var(--t); }
.hop label { position: relative; display: grid; place-items: center; height: 72px; border-radius: var(--radius); }
.hop input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; }
.hop label:has(:focus-visible) { outline: 2px solid var(--focus); outline-offset: 2px; }
.hop :checked + b { transform: translateY(-1px); transition: transform 290ms cubic-bezier(.3,20,.6,1); }
.hop:is(:not(:hover), :has(:focus-visible))::before, .hop:is(:not(:hover), :has(:focus-visible)) b { transition-duration: 0s; } /* arrow keys land at once */
```

## tab pill glide

`--n` is how many. widen `--cell` for longer words; what then no longer fits a phone is a menu. the script only says which way it goes.

```html
<div class="glide" role="radiogroup" aria-label="View" style="--n: 4">
  <label><input type="radio" name="view" checked>List</label>
  <label><input type="radio" name="view">Board</label>
  <label><input type="radio" name="view">Map</label>
  <label><input type="radio" name="view">Files</label>
</div>
```

```css
@property --l { syntax: "<length-percentage>"; inherits: false; initial-value: 0px; }
@property --r { syntax: "<length-percentage>"; inherits: false; initial-value: 0px; }
.glide { --i: 0; position: relative; isolation: isolate; display: inline-grid; max-width: 100%; grid-template-columns: repeat(var(--n), minmax(0, var(--cell, 76px))); border-radius: var(--radius); background: var(--accent-soft); }
.glide::before { content: ""; position: absolute; inset: 0; z-index: -1; background: var(--ground);
  --l: calc(var(--i) / var(--n) * 100%); --r: calc((var(--n) - 1 - var(--i)) / var(--n) * 100%);
  clip-path: inset(3px calc(var(--r) + 3px) 3px calc(var(--l) + 3px) round max(calc(var(--radius) - 3px), var(--radius) / 2));
  transition: --r 150ms ease-out, --l 290ms cubic-bezier(.3,0,.2,1); }
.glide[data-back]::before { transition: --l 150ms ease-out, --r 290ms cubic-bezier(.3,0,.2,1); }
.glide:is(:not(:hover), :has(:focus-visible))::before { transition-duration: 0s; } /* arrow keys land at once */
.glide label { position: relative; display: grid; place-items: center; height: 44px; border-radius: var(--radius); color: var(--ink-muted); transition: color 200ms; }
.glide label:has(:checked) { color: var(--ink); }
.glide input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; }
.glide label:has(:focus-visible) { outline: 2px solid var(--focus); outline-offset: 2px; }
```

```js
for (const set of document.querySelectorAll('.glide')) {
  const all = [...set.querySelectorAll('input')];
  let at = 0;
  const move = to => { set.toggleAttribute('data-back', to < at); set.style.setProperty('--i', at = to); };
  move(all.findIndex(i => i.checked));
  set.addEventListener('change', e => move(all.indexOf(e.target)));
}
```

## plus to cross

```html
<details class="cross"><summary>Can I change my plan later?</summary><p>Yes, any day, in settings.</p></details>
```

```css
.cross summary { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 44px; cursor: pointer; }
.cross summary::-webkit-details-marker { display: none; }
.cross summary::after { content: ""; flex: none; width: 14px; height: 14px; transition: transform var(--t);
  background: linear-gradient(currentColor 0 0) center/100% 1.5px no-repeat, linear-gradient(currentColor 0 0) center/1.5px 100% no-repeat; }
.cross[open] summary::after { transform: rotate(45deg); }
```

## origin-aware menu

the script puts the menu beside its button, flips it when there is no room, keeps it on the screen and sets the origin to the button's middle. a menu taller than the screen scrolls inside itself. escape, a press outside and focus coming back are the browser's own.

```html
<button class="btn" type="button" popovertarget="more">More</button>
<div class="grow" id="more" popover><button type="button">Edit</button><button type="button">Copy link</button><button type="button">Archive</button></div>
```

```css
.grow { box-sizing: border-box; inset: auto; margin: 0; padding: 4px; max-width: calc(100vw - 16px); max-height: calc(100dvh - 16px); overflow: auto; overscroll-behavior: contain; border: 1px solid var(--hairline); border-radius: var(--radius); background: var(--surface); color: var(--ink);
  transform-origin: var(--x, 0) var(--y, 0); opacity: 0; scale: .95; transition: opacity 120ms ease-out, scale 120ms ease-out, display 120ms allow-discrete, overlay 120ms allow-discrete; }
.grow:popover-open { opacity: 1; scale: 1; transition: opacity 120ms ease-out, scale var(--t); }
@starting-style { .grow:popover-open { opacity: 0; scale: .95; } }
.grow button { display: block; width: 100%; min-width: 160px; min-height: 44px; padding: 0 12px; border: 0; border-radius: max(calc(var(--radius) - 5px), var(--radius) / 2); background: none; color: inherit; font: inherit; text-align: left; }
.grow button:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
@media (hover: hover) { .grow button:hover { background: var(--accent-soft); } }
```

```js
for (const menu of document.querySelectorAll('.grow')) {
  menu.addEventListener('beforetoggle', e => { if (e.newState === 'open') menu.style.visibility = 'hidden'; }); // no flash before it is placed
  menu.addEventListener('toggle', e => {
    menu.style.visibility = '';
    if (e.newState !== 'open') return;
    const b = document.querySelector(`[popovertarget=${menu.id}]`).getBoundingClientRect();
    const w = menu.offsetWidth, h = menu.offsetHeight, below = b.bottom + h + 12 < innerHeight || b.top < h + 12;
    const left = Math.max(8, Math.min(b.left, innerWidth - w - 8));
    const top = Math.max(8, Math.min(below ? b.bottom + 4 : b.top - h - 4, innerHeight - h - 8));
    Object.assign(menu.style, { left: `${left}px`, top: `${top}px` });
    menu.style.setProperty('--x', `${b.left + b.width / 2 - left}px`);
    menu.style.setProperty('--y', `${b.top + b.height / 2 - top}px`);
  });
  addEventListener('scroll', () => menu.hidePopover(), { passive: true });
}
```

## search expand

it is a real field all along, cut down to its icon, so a tab or a press opens it and there is no script. it stays open while it holds text.

```html
<label class="seek"><svg class="ic" aria-hidden="true"><use href="#find"/></svg><input type="search" aria-label="Search notes" placeholder="Search notes"></label>
```

```css
.seek { --on: 0; --off: calc(1 - var(--on)); --w: min(260px, 100vw - 32px); position: relative; display: block; width: var(--w); height: 44px; background: var(--accent-soft);
  clip-path: inset(0 0 0 calc(var(--off) * (100% - 44px)) round 22px); transition: clip-path var(--t); }
.seek:focus-within, .seek:has(input:not(:placeholder-shown)) { --on: 1; }
.seek .ic { position: absolute; top: 14px; left: 14px; pointer-events: none; transform: translateX(calc(var(--off) * (var(--w) - 44px))); transition: transform var(--t); }
.seek input { box-sizing: border-box; width: 100%; height: 100%; padding: 0 16px 0 42px; border: 1.5px solid transparent; border-radius: 999px; outline: none; background: none; color: var(--ink); font: inherit; font-size: 16px; opacity: var(--on); cursor: pointer; transition: opacity 80ms; }
.seek:focus-within input { transition: opacity 160ms 160ms; } /* after the icon has passed */
.seek input:focus { border-color: var(--focus); cursor: text; }
```

## skeleton handoff

only for a wait. what is already there, or arrives within 200ms, shows at once with no pass, so a page never reveals itself on load. after a real wait one last pass uncovers the content. give the bones the size of what comes. a failure says so in the same place.

```html
<div class="hand" aria-busy="true"><div class="bones" aria-hidden="true"><i></i><i></i><i></i></div><div class="real"></div></div>
```

```css
@property --s { syntax: "<percentage>"; inherits: true; initial-value: 0%; }
@keyframes sweep { to { --s: 130%; } }
@keyframes reveal { to { --s: 130%; } }
.hand { position: relative; display: grid; }
.hand > * { grid-area: 1/1; }
.hand[aria-busy=true] { animation: sweep 1.4s linear infinite; }
.hand[aria-busy=true][data-away] { animation-play-state: paused; } /* off screen */
.hand[data-pass] { animation: reveal 800ms cubic-bezier(.4,0,.4,1) forwards; }
.bones { display: grid; align-content: start; gap: 8px; visibility: hidden; } /* it keeps its room */
.hand:is([aria-busy=true], [data-pass]) .bones { visibility: visible; }
.bones i { height: 16px; border-radius: var(--radius-sm); background: linear-gradient(100deg, transparent calc(var(--s) - 30%), var(--ground) calc(var(--s) - 15%), transparent var(--s)) var(--hairline); }
.bones i:last-child { width: 60%; }
.hand[data-pass] .bones { mask: linear-gradient(100deg, transparent calc(var(--s) - 15%), var(--ink) var(--s)); }
.hand[data-pass] .real { mask: linear-gradient(100deg, var(--ink) calc(var(--s) - 15%), transparent var(--s)); }
```

```js
const load = async hand => 'Saved on the server, so it opens the same on your phone.'; // yours
const away = new IntersectionObserver(all => all.forEach(e => e.target.toggleAttribute('data-away', !e.isIntersecting)));
for (const hand of document.querySelectorAll('.hand[aria-busy=true]')) {
  const from = performance.now(), real = hand.querySelector('.real');
  const show = (text, pass) => { real.textContent = text; hand.toggleAttribute('data-pass', pass); hand.ariaBusy = 'false'; away.unobserve(hand); };
  away.observe(hand);
  load(hand).then(text => show(text, performance.now() - from > 200), () => show('This did not load.', false)); // or your reason and a retry
}
```

## rolling digits

whole numbers only, no decimals. the real number is text for a screen reader, the reels are hidden from it. call `show` with the new value.

```html
<button class="btn" type="button">Add one</button> <span class="odo"><span class="said" role="status"></span><span aria-hidden="true">1,298</span></span>
```

```css
.odo { font-variant-numeric: tabular-nums; }
.odo > span:last-child { display: inline-flex; height: 1.5em; line-height: 1.5; overflow: clip; }
.odo i { font-style: normal; white-space: pre; transform: translateY(calc(var(--d, 0) * -1.5em)); transition: transform 400ms cubic-bezier(.65,0,.35,1); }
```

```js
for (const odo of document.querySelectorAll('.odo')) {
  const [said, reel] = odo.children;
  const show = n => {
    const text = n.toLocaleString('en');
    while (reel.childElementCount > text.length) reel.firstElementChild.remove();
    while (reel.childElementCount < text.length) {
      const c = text.at(-1 - reel.childElementCount), i = document.createElement('i');
      i.textContent = /\d/.test(c) ? [...'0123456789'].join('\n') : c;
      reel.prepend(i);
    }
    [...text].forEach((c, k) => reel.children[k].style.setProperty('--d', +c || 0));
  };
  let total = +reel.textContent.replace(/\D/g, '');
  reel.textContent = '';
  show(total);
  odo.previousElementSibling.addEventListener('click', () => { show(++total); said.textContent = total.toLocaleString('en'); }); // yours
}
```
