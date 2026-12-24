# micro-interactions: hover

part of `design`. offered, never added on your own: only the one the user said yes to or `brand.md` names, the same one everywhere. the index and the shared block every recipe needs: [micro.md](micro.md).

## arrow relay

```html
<a class="btn mi relay" href="#">Read the guide <span aria-hidden="true"><svg class="ic"><use href="#arr"/></svg><svg class="ic"><use href="#arr"/></svg></span></a>
```

```css
.relay span { display: grid; place-items: center; width: 32px; height: 32px; margin-right: -14px; overflow: clip; border-radius: max(calc(var(--radius) - 6px), var(--radius) / 2); background: var(--accent-ink); color: var(--accent); }
.relay .ic { grid-area: 1/1; transform: translateX(calc(var(--on) * 32px)); transition: transform var(--t); }
.relay .ic + .ic { transform: translateX(calc(var(--off) * -32px)); }
```

## letter roll

one line only, and not for joined scripts such as arabic. the link keeps one name, the letters are hidden from a screen reader.

```html
<a class="mi roll" href="#"><span>Field notes</span></a>
```

```css
.roll { display: inline-flex; align-items: center; min-height: 44px; text-decoration: none; font-kerning: none; }
.roll > span { display: inline-flex; overflow: clip; line-height: 1.4; white-space: pre; }
.roll i { position: relative; font-style: normal; transform: translateY(calc(var(--on) * -100%)); transition: transform var(--t) calc(var(--n) * 16ms); }
.roll i::after { content: attr(data-c); position: absolute; top: 100%; left: 0; }
```

```js
for (const box of document.querySelectorAll('.roll > span')) {
  const text = box.textContent;
  box.parentElement.setAttribute('aria-label', text);
  box.setAttribute('aria-hidden', 'true');
  box.replaceChildren(...Array.from(new Intl.Segmenter().segment(text), ({ segment }, n) => {
    const i = document.createElement('i');
    i.textContent = i.dataset.c = segment;
    i.style.setProperty('--n', n);
    return i;
  }));
}
```

## square fill

the second label is a copy in swapped colors, uncovered by `clip-path`, so the text changes color exactly at the edge.

```html
<a class="btn mi fill" href="#">Open the report <svg class="ic" aria-hidden="true"><use href="#arr"/></svg><span aria-hidden="true">Open the report <svg class="ic"><use href="#arr"/></svg></span></a>
```

```css
.btn.fill:is(*, :hover) { background: var(--accent-soft); color: var(--ink); }
.fill .ic { margin: 0 -6px 0 6px; } /* centers it in its 32px square */
.fill > span { --in: calc(var(--off) * 6px); position: absolute; inset: 0; display: flex; align-items: center; gap: inherit; padding: inherit; background: var(--accent); color: var(--accent-ink);
  clip-path: inset(var(--in) var(--in) var(--in) calc(var(--off) * (100% - 38px)) round max(var(--radius) - var(--in), var(--radius) / 2));
  transition: clip-path var(--t); }
```

## lift and tilt

```html
<a class="btn mi tilt" href="#">See the source <svg class="ic" aria-hidden="true"><use href="#arr"/></svg></a>
```

```css
.tilt { translate: 0 calc(var(--on) * -2px); transition: translate var(--t); }
.tilt::after { content: ""; position: absolute; inset: 0 0 -2px; } /* no flicker at the bottom edge */
.tilt .ic { transform: rotate(calc(var(--on) * -45deg)); transition: transform var(--t); }
```

## brackets

leave 16px free around it.

```html
<a class="btn mi brackets" href="#">View the set</a>
```

```css
.btn.brackets:is(*, :hover) { background: none; color: var(--ink); }
.brackets { border: 1.5px solid; border-radius: 0; }
.brackets::before { content: ""; position: absolute; inset: -9px; border: 1.5px solid; pointer-events: none;
  --cut: var(--ink) 10px, transparent 0 calc(100% - 10px), var(--ink) 0;
  mask: linear-gradient(var(--cut)) intersect, linear-gradient(90deg, var(--cut));
  opacity: var(--on); transform: scale(calc(1 + var(--off) * .1), calc(1 + var(--off) * .25));
  transition: opacity var(--t), transform var(--t); }
```

## pen underline

a link inside a paragraph keeps its underline at rest.

```html
<a class="mi pen" href="#">Press kit</a>
```

```css
.pen { display: inline-flex; align-items: center; min-height: 44px; text-decoration: none; }
.pen::after { content: ""; position: absolute; inset: auto 0 8px; height: 1.5px; background: currentColor;
  transform: scaleX(var(--on)); transform-origin: calc(var(--off) * 100%); transition: transform var(--t); }
```
