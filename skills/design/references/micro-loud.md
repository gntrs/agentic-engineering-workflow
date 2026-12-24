# micro-interactions: loud

part of `design`. never by default, never picked for them: only the one the user or `brand.md` named, or the user said yes to. the index and the shared block every recipe needs: [micro.md](micro.md).

## tracing line

`rx` is the kit's radius.

```html
<a class="btn mi trace" href="#">Join the list <svg aria-hidden="true"><rect width="100%" height="100%" rx="12" pathLength="1"/></svg></a>
```

```css
.btn.trace:is(*, :hover) { background: none; color: var(--ink); }
.trace { box-shadow: inset 0 0 0 1.5px var(--hairline); }
.trace svg { position: absolute; inset: .75px; width: calc(100% - 1.5px); height: calc(100% - 1.5px); overflow: visible; fill: none; stroke: currentColor; stroke-width: 1.5; }
.trace rect { stroke-dasharray: 1 2; stroke-dashoffset: calc(var(--off) * 1.01); transition: stroke-dashoffset 700ms cubic-bezier(.65,0,.35,1); }
```

## cursor ring

the real cursor stays. white under `difference` shows on any ground. the keyboard and reduced motion get the ring open on the control, no trail.

```html
<a class="btn" href="#" data-ring>Enter</a>
```

```css
.ring { position: fixed; top: -16px; left: -16px; z-index: 9; box-sizing: border-box; width: 32px; height: 32px; color: #fff; border: 1.5px solid; border-radius: 50%; mix-blend-mode: difference; pointer-events: none; opacity: 0; transition: opacity var(--t), scale var(--t), background-color var(--t); }
.ring[data-at] { opacity: 1; }
.ring[data-at=open] { scale: 1.7; background: color-mix(in srgb, currentColor 20%, transparent); }
```

```js
const ring = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'ring' }));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let x, y, tx, ty, raf = 0, held = null;
const tick = () => {
  x += (tx - x) * .2; y += (ty - y) * .2;
  ring.style.translate = `${x}px ${y}px`;
  raf = Math.hypot(tx - x, ty - y) > .1 ? requestAnimationFrame(tick) : 0;
};
const hide = () => { held = null; delete ring.dataset.at; };
const point = (el, e) => {
  if (!el && calm.matches) return hide();
  const r = el?.getBoundingClientRect(), mid = r && (calm.matches || !e);
  tx = mid ? r.x + r.width / 2 : e.clientX;
  ty = mid ? r.y + r.height / 2 : e.clientY;
  if (x === undefined || mid) { x = tx; y = ty; }
  ring.dataset.at = el ? 'open' : 'idle';
  raf ||= requestAnimationFrame(tick);
};
addEventListener('pointermove', e => e.pointerType === 'mouse' && point(e.target.closest?.('[data-ring]'), e));
addEventListener('focusin', e => e.target.matches('[data-ring]:focus-visible') && point(held = e.target));
addEventListener('scroll', () => held && point(held), { passive: true, capture: true });
addEventListener('focusout', hide);
document.documentElement.addEventListener('pointerleave', hide);
```

## magnetic button

the wrapper's padding is the field that pulls. it takes real space above and below, and none at the sides, so the button keeps the edge of its column. the keyboard gets a small lift, reduced motion gets none.

```html
<span class="pull"><a class="btn" href="#"><span>Try the demo</span></a></span>
```

```css
.pull { --x: 0; --y: 0; display: inline-block; }
@media (hover: hover) { .pull { padding: 24px; margin: 0 -24px; } }
.pull:has(:focus-visible) { --y: -10; }
.pull .btn { translate: calc(var(--x) * .25px) calc(var(--y) * .25px); transition: translate var(--t); }
.pull .btn > span { translate: calc(var(--x) * .15px) calc(var(--y) * .15px); transition: translate var(--t); }
@media (prefers-reduced-motion: reduce) { .pull .btn, .pull .btn > span { translate: none; } }
```

```js
for (const pull of document.querySelectorAll('.pull')) {
  const lean = (x, y) => { pull.style.setProperty('--x', x); pull.style.setProperty('--y', y); };
  pull.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = pull.getBoundingClientRect();
    lean(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
  });
  pull.addEventListener('pointerleave', () => { pull.style.removeProperty('--x'); pull.style.removeProperty('--y'); });
}
```

## velocity tilt

the slider speaks its own value, the bubble is for the eye. arrow keys move it without the swing.

```html
<label class="swing">Volume <input type="range" value="20"><b aria-hidden="true">20</b></label>
```

```css
.swing { position: relative; display: block; container-type: inline-size; width: min(280px, 100%); }
.swing input { display: block; width: 100%; height: 44px; margin: 36px 0 0; accent-color: var(--accent); }
.swing b { position: absolute; left: -12px; bottom: 42px; width: 40px; pointer-events: none; translate: calc(var(--v, .2) * (100cqw - 16px)); padding: 4px 0; border-radius: var(--radius-sm); background: var(--accent); color: var(--accent-ink); font-variant-numeric: tabular-nums; text-align: center; transform-origin: 50% 150%; }
```

```js
for (const box of document.querySelectorAll('.swing')) {
  const input = box.querySelector('input'), bubble = box.querySelector('b');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const at = () => (input.value - input.min) / ((input.max || 100) - input.min);
  let last = at(), turn = 0, speed = 0, raf = 0, keys = false;
  const swing = () => {
    const now = at(), want = Math.max(-35, Math.min(35, (last - now) * 700));
    last = now;
    speed = (speed + (want - turn) * .12) * .82;
    turn += speed;
    raf = Math.abs(turn) + Math.abs(speed) > .1 ? requestAnimationFrame(swing) : 0;
    bubble.style.rotate = raf ? `${turn}deg` : '';
  };
  const show = () => { bubble.textContent = input.value; box.style.setProperty('--v', at()); };
  input.addEventListener('keydown', () => { keys = true; });
  input.addEventListener('pointerdown', () => { keys = false; });
  input.addEventListener('input', () => { show(); if (!calm.matches && !keys) raf ||= requestAnimationFrame(swing); else last = at(); });
  show();
}
```

## liquid heart

a checkbox underneath, so space works and it says checked. `--like` is the brand's color for it.

```html
<label class="heart"><input type="checkbox" aria-label="Like"><svg viewBox="0 0 24 24" aria-hidden="true">
  <clipPath id="heart"><path id="heart-line" d="M12 20.5C6 16 3 12.8 3 9a4.8 4.8 0 0 1 9-2.4A4.8 4.8 0 0 1 21 9c0 3.8-3 7-9 11.5Z"/></clipPath>
  <g clip-path="url(#heart)"><g><path d="M0 3q3-3 6 0t6 0 6 0 6 0 6 0 6 0 6 0 6 0V30H0Z"/></g></g><use href="#heart-line"/></svg></label>
```

```css
.heart { position: relative; display: inline-grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; }
.heart input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; }
.heart:has(:focus-visible) { outline: 2px solid var(--focus); }
.heart svg { width: 28px; height: 28px; overflow: visible; fill: var(--like, var(--accent)); pointer-events: none; }
.heart use { fill: none; stroke: var(--ink); stroke-width: 1.5; stroke-linejoin: round; transition: stroke 200ms 600ms; }
.heart g g { transform: translateY(19px); transition: transform 240ms ease-out; }
.heart g path { transition: transform 1.2s cubic-bezier(.2,.6,.3,1); }
.heart :checked + svg use { stroke: var(--like, var(--accent)); }
.heart :checked + svg g g { transform: translateY(-3px); transition: transform 900ms cubic-bezier(.2,.4,.5,1); }
.heart :checked + svg g path { transform: translateX(-24px); }
```

## arc to bag

one bag for the page, any number of `.shop` products. the copy grows to 1.3 with a deeper shadow at the top of the arc, then shrinks into the bag, and the count changes when it lands. reduced motion only changes the count.

```html
<a class="bag" href="#">Bag <b>0</b></a><span class="said" role="status"></span>
<div class="shop"><span class="thing" aria-hidden="true"></span><button class="btn" type="button">Add to bag</button></div>
```

```css
.shop { display: flex; align-items: center; gap: 16px; }
.thing { width: 56px; height: 56px; border-radius: var(--radius); background: var(--accent); } /* the product picture */
.flying { position: fixed; z-index: 9; margin: 0; pointer-events: none; }
.bag { display: inline-flex; align-items: center; gap: 6px; min-width: 56px; min-height: 44px; font-variant-numeric: tabular-nums; }
```

```js
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const bag = document.querySelector('.bag'), said = bag.nextElementSibling, count = bag.querySelector('b');
const land = () => { count.textContent = +count.textContent + 1; said.textContent = `${count.textContent} in the bag`; };
for (const shop of document.querySelectorAll('.shop')) shop.querySelector('.btn').addEventListener('click', () => {
  if (calm.matches) return land();
  const thing = shop.querySelector('.thing'), copy = thing.cloneNode(true);
  const a = thing.getBoundingClientRect(), b = bag.getBoundingClientRect();
  const dx = b.x + b.width / 2 - a.x - a.width / 2, dy = b.y + b.height / 2 - a.y - a.height / 2;
  copy.classList.add('flying');
  Object.assign(copy.style, { left: `${a.x}px`, top: `${a.y}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.append(copy);
  copy.animate(Array.from({ length: 25 }, (_, k) => {
    const t = k / 24, up = 4 * t * (1 - t);
    return {
      transform: `translate(${dx * t}px, ${dy * t - 72 * up}px) scale(${1 + .3 * up - .7 * t ** 4})`,
      boxShadow: `0 ${20 * up}px ${28 * up}px color-mix(in srgb, var(--ink) ${25 * up}%, transparent)`,
      opacity: t > .9 ? (1 - t) * 10 : 1,
    };
  }), { duration: 600, easing: 'cubic-bezier(.45,0,.55,1)' }).onfinish = () => { copy.remove(); land(); };
});
```
