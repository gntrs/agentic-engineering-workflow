// builds the readme images in assets/. run: node scripts/make-assets.mjs (OUT=<dir> writes them somewhere else)
// one font, figtree (assets/fonts, sil open font license), embedded so github's image proxy renders it.
// two colors, blue and cream. the drawn ones carry their own blue ground, so one file reads on a light and a dark page.
// each picture comes twice: wide, and a phone one with the type set bigger. a meme comes once.
import { readFileSync, writeFileSync } from 'node:fs';

const BLUE = '#2a1fd0', CREAM = '#f3ecdc', SOFT = '#cfc9ea';
const here = (p) => new URL(`../${p}`, import.meta.url);
const b64 = (p) => readFileSync(here(p)).toString('base64');
const FACE = [400, 500].map((w) => `@font-face{font-family:f;font-weight:${w};src:url(data:font/woff2;base64,${b64(`assets/fonts/figtree-latin-${w}-normal.woff2`)}) format('woff2')}`).join('\n');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const svg = (w, h, body, ground = true) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<style>${FACE}
text{font-family:f,sans-serif}</style>
<defs>
<marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${CREAM}"/></marker>
<pattern id="dash" width="14" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M7 3V17" stroke="${CREAM}" stroke-width="3.5" stroke-linecap="round"/></pattern>
<filter id="crayon" x="-5%" y="-40%" width="110%" height="180%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="B"/></filter>
</defs>
${ground ? `<rect width="${w}" height="${h}" rx="20" fill="${BLUE}"/>` : ''}
${body}
</svg>
`;
const text = (x, y, size, s, { fill = CREAM, weight = 400, anchor = 'start', track = 0 } = {}) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${track}">${esc(s)}</text>`;
const arrow = (d) => `<path d="${d}" fill="none" stroke="${CREAM}" stroke-width="2" marker-end="url(#a)"/>`;
const underline = (x, y, w) => `<path d="M${x} ${y}Q${x + w / 2} ${y - 9} ${x + w} ${y - 2}M${x + w * 0.08} ${y + 11}Q${x + w / 2} ${y + 3} ${x + w * 0.93} ${y + 9}" fill="none" stroke="${CREAM}" stroke-width="5" stroke-linecap="round" filter="url(#crayon)"/>`;

// a print: a photo in a frame, turned a little. cx and cy are its middle.
let clips = 0;
const print = (file, cx, cy, w, h, turn, pad = 12, frame = CREAM) => {
  const id = `p${clips++}`;
  return `<g transform="translate(${cx} ${cy}) rotate(${turn})"><rect x="${-w / 2 - pad}" y="${-h / 2 - pad}" width="${w + pad * 2}" height="${h + pad * 2}" rx="8" fill="${frame}"/><clipPath id="${id}"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="3"/></clipPath><image href="data:image/jpeg;base64,${b64(file)}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/></g>`;
};

// a step: a title, a line or two under it. strong is the filled one, the step the picture is about.
const step = (x, y, w, h, title, subs, { strong = false, size = 26, sub = 18 } = {}) => {
  const gap = sub * 1.35, block = size * 0.72 + subs.length * gap, top = y + (h - block) / 2 + size * 0.72;
  const ink = strong ? BLUE : CREAM;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${strong ? CREAM : 'none'}" stroke="${CREAM}" stroke-width="2"/>
${text(x + w / 2, top, size, title, { fill: ink, weight: 500, anchor: 'middle' })}
${subs.map((s, i) => text(x + w / 2, top + gap * (i + 1), sub, s, { fill: strong ? BLUE : SOFT, anchor: 'middle' })).join('\n')}`;
};

const hero = () => svg(1200, 520, `
${text(72, 262, 116, 'let him /cook', { weight: 500, track: -5 })}
${underline(414, 292, 280)}
${text(76, 366, 32, 'skills for coding agents. they plan, build and', { fill: SOFT })}
${text(76, 408, 32, 'review the work, then stop for your yes.', { fill: SOFT })}
${print('assets/let-him-cook.jpg', 984, 260, 270, 386, 4, 14)}`);

const heroPhone = () => svg(600, 760, `
${print('assets/let-him-cook.jpg', 300, 246, 270, 376, 4, 14)}
${text(300, 566, 84, 'let him /cook', { weight: 500, track: -3.5, anchor: 'middle' })}
${underline(328, 594, 200)}
${text(300, 660, 30, 'skills for coding agents. they plan,', { fill: SOFT, anchor: 'middle' })}
${text(300, 700, 30, 'build, review, then stop for your yes.', { fill: SOFT, anchor: 'middle' })}`);

const flow = () => svg(1200, 360, `
${step(48, 130, 160, 100, 'your task', ['one line'])}
${arrow('M208 180H254')}
${step(258, 130, 160, 100, '/cook', ['sizes it'])}
${arrow('M418 168L474 102')}${arrow('M418 192L474 258')}
${step(478, 48, 220, 100, 'quick', ['the main agent alone'])}
${step(478, 212, 220, 100, 'build', ['helpers, reviewed early'])}
${arrow('M698 98L754 168')}${arrow('M698 262L754 192')}
${step(758, 130, 170, 100, '/preship', ['shows it all'])}
${arrow('M928 180H974')}
${step(978, 130, 174, 100, 'your yes', ['then it goes out'], { strong: true })}`);

const flowPhone = () => svg(600, 850, `
${step(150, 40, 300, 112, 'your task', ['one line'], { size: 34, sub: 25 })}
${arrow('M300 152V190')}
${step(150, 194, 300, 112, '/cook', ['sizes it'], { size: 34, sub: 25 })}
${arrow('M240 306L170 352')}${arrow('M360 306L430 352')}
${step(36, 356, 252, 136, 'quick', ['the main agent', 'alone'], { size: 34, sub: 25 })}
${step(312, 356, 252, 136, 'build', ['up to 3 helpers,', 'reviewed early'], { size: 34, sub: 25 })}
${arrow('M170 492L240 538')}${arrow('M430 492L360 538')}
${step(150, 542, 300, 112, '/preship', ['shows it all'], { size: 34, sub: 25 })}
${arrow('M300 654V692')}
${step(150, 696, 300, 112, 'your yes', ['then it goes out'], { strong: true, size: 34, sub: 25 })}`);

// numbers: CHANGELOG.md, 2.0.3. two runs each: solid up to the slower run, dashed lines up to the faster one.
const SPEED = [['"make it faster"', 33, 44], ['/delusion', 142, 287]];
const bars = (x, y, w, h, gap, size) => SPEED.map(([name, low, high], i) => {
  const top = y + i * gap, at = (n) => (w * n) / 287;
  return `${text(x, top - 16, size, name, { weight: 500 })}${text(x + w, top - 16, size, `${low} to ${high}x faster`, { weight: 500, anchor: 'end' })}
<rect x="${x}" y="${top}" width="${at(high)}" height="${h}" rx="8" fill="url(#dash)" stroke="${CREAM}" stroke-width="2"/><path d="M${x + at(low)} ${top}H${x + 8}a8 8 0 0 0 -8 8V${top + h - 8}a8 8 0 0 0 8 8H${x + at(low)}Z" fill="${CREAM}"/>`;
}).join('\n');
const proof = () => svg(1200, 430, `
${text(72, 98, 46, 'one slow function, two ways to ask', { weight: 500, track: -1.4 })}
${bars(72, 186, 1056, 44, 112, 26)}
${text(72, 388, 21, 'two runs each, opus. same output, every hidden check passed. solid: slower run, dashed: faster run.', { fill: SOFT })}`);
const proofPhone = () => svg(600, 540, `
${text(36, 88, 33, 'one slow function, two ways to ask', { weight: 500, track: -1.4 })}
${bars(36, 188, 528, 54, 136, 28)}
${text(36, 444, 25, 'two runs each, opus. every check passed.', { fill: SOFT })}
${text(36, 480, 25, 'solid: slower run, dashed: faster run.', { fill: SOFT })}`);

// one meme, one print, no ground: the frame is blue so it shows on a light and a dark page.
const meme = (name, turn) => () => svg(360, 360, print(`assets/memes/${name}.jpg`, 180, 180, 296, 296, turn, 12, BLUE), false);

const out = process.env.OUT ? new URL(`file://${process.env.OUT}/`) : here('assets/');
const all = { hero, 'hero-phone': heroPhone, flow, 'flow-phone': flowPhone, proof, 'proof-phone': proofPhone, 'meme-lies': meme('lies-again', -3), 'meme-cook': meme('bro-cook', 3), 'meme-replaced': meme('replaced', -2), 'meme-god': meme('only-god', 3) };
for (const [name, draw] of Object.entries(all)) { clips = 0; writeFileSync(new URL(`${name}.svg`, out), draw()); }
console.log(`assets written: ${Object.keys(all).join(', ')}`);
