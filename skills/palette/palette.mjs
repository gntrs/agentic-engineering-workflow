#!/usr/bin/env node
// one color in, a set of ui color tokens out, light and dark. no dependencies.
//   node palette.mjs <hex> [--tinted] [--series N] [--css | --json]
//   node palette.mjs <hex> --reel [--accent-brightness N]     the four colors of the golden ratio method, as is
//   node palette.mjs --self-test
// built in oklch, where equal steps of lightness look equal and darkening a color does not turn it to mud.
// every pair that carries text, each kind of type on each fill, is solved, then measured by checks that are able to fail.

// ---- color math
export function parseHex(input) {
  if (typeof input !== 'string') throw new Error('give one hex color, like #00B2A9');
  let h = input.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, (c) => c + c);
  if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`not a hex color: ${input}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
export const toHex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function toLch(rgb) {
  const [r, g, b] = rgb.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: L, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
}
function lchToLinear({ l, c, h }) {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
}
const inGamut = (v) => v.every((x) => x >= -0.0005 && x <= 1.0005);
export function toRgb(lch) { // out of range for a screen: keep the lightness and the hue, give up chroma
  const c0 = { ...lch, l: Math.min(1, Math.max(0, lch.l)) };
  let v = lchToLinear(c0);
  if (!inGamut(v)) {
    let lo = 0, hi = c0.c;
    for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; if (inGamut(lchToLinear({ ...c0, c: mid }))) lo = mid; else hi = mid; }
    v = lchToLinear({ ...c0, c: lo });
  }
  return v.map((x) => Math.round(Math.min(1, Math.max(0, gam(Math.min(1, Math.max(0, x))))) * 255));
}

const luminance = (rgb) => { const [r, g, b] = rgb.map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function contrastRatio(a, b) { // wcag 2
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const apart = (a, b) => { // how different two colors look, in oklab
  const p = toLch(a), q = toLch(b), r = Math.PI / 180;
  return Math.hypot(p.l - q.l, p.c * Math.cos(p.h * r) - q.c * Math.cos(q.h * r), p.c * Math.sin(p.h * r) - q.c * Math.sin(q.h * r));
};
const apcaY = (rgb) => { const y = rgb.reduce((t, v, i) => t + (v / 255) ** 2.4 * [0.2126729, 0.7151522, 0.072175][i], 0); return y < 0.022 ? y + (0.022 - y) ** 1.414 : y; };
const lc = (text, bg) => { // apca, a second measure of how well type reads. used only to choose between two labels that both pass wcag 2 or both fall short
  const t = apcaY(text), g = apcaY(bg), s = g > t ? (g ** 0.56 - t ** 0.57) * 1.14 : (g ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(s) < 0.1 ? 0 : (Math.abs(s) - 0.027) * 100;
};
const hueGap = (a, b) => Math.min(Math.abs(a - b) % 360, 360 - (Math.abs(a - b) % 360));

// ---- the system
const WHITE = [255, 255, 255];
const WHITE_LEAD = 20;         // how far ahead white has to be, in apca points, before the color moves for it
const STATE_STEP = 0.02;      // the smallest step between two fills the eye still sees
const MIN_CHROMA = 0.04;      // under this there is no color to build from
const ERROR_HUE = 27;         // one fixed red for errors, whatever the brand is
const GOLDEN_ANGLE = 360 - 360 / ((1 + Math.sqrt(5)) / 2);

// a yellow darkened at its own hue goes olive. real ramps turn it toward orange on the way down.
// strongest on pure yellow, fading to nothing at orange and at lime, so no hue jumps.
const warm = (h, from, to) => h - Math.max(0, Math.min(1, (h - 75) / 10, (118 - h) / 10)) * Math.min(30, Math.max(0, (from - to) * 75));
const YELLOW_L = 0.9;         // where a yellow is at its cleanest: the lightness the chart colors are turned from

function walk(start, step, ok, { min = 0.1, max = 0.985 } = {}) { // move lightness until ok, or the edge
  let c = { ...start };
  for (let i = 0; i < 400 && !ok(toRgb(c)); i++) {
    const l = c.l + step;
    if ((step < 0 && l < min) || (step > 0 && l > max)) break;
    c = { ...c, l, h: start.warmFrom === undefined ? c.h : warm(start.h0 === undefined ? start.h : start.h0, start.warmFrom, l) };
  }
  return c;
}

function theme(brand, dark, tinted, broken) {
  const b = toLch(brand);
  const nc = tinted ? Math.min(0.01, b.c * 0.08) : 0;                 // how much of the hue the grays carry
  const N = (l, k = 1) => toRgb({ l, c: nc * k, h: b.h });
  const ground = dark ? N(0.17) : tinted ? N(0.991) : WHITE;
  const surface = dark ? N(0.215) : N(0.972);
  const ink = broken === 'ink' ? N(0.6) : dark ? N(0.94) : N(0.2, 1.5);
  const both = (rgb, min) => contrastRatio(rgb, ground) >= min && contrastRatio(rgb, surface) >= min;
  const toInk = dark ? 0.005 : -0.005;                                 // the direction type moves to gain contrast

  // the four fills type can sit on: the page, a surface, a selected row, a bad field. every kind of type is solved
  // against all four, so a caption in a selected row and a placeholder in a bad field read too.
  // two cases need care with the bad field: a brand that is itself reddish, and a brand whose soft fill lands on
  // its pink. in both it keeps the plain fill, so nothing looks disabled
  const softC = Math.min(dark ? 0.06 : 0.045, b.c * 0.3);
  let soft = toRgb({ l: dark ? 0.27 : 0.955, c: softC, h: b.h });
  if (broken === 'soft') soft = toRgb({ l: dark ? 0.45 : 0.85, c: b.c * 0.5, h: b.h });
  const pink = toRgb({ l: dark ? 0.27 : 0.955, c: 0.05, h: ERROR_HUE });
  const reddish = hueGap(b.h, ERROR_HUE) < 45;                         // reds, corals, pinks, oranges
  const alike = apart(pink, soft) < 0.025;
  let errorSoft = reddish || alike ? ground : pink;
  const reads = (rgb) => [ground, surface, soft, errorSoft].every((bg) => contrastRatio(rgb, bg) >= 4.5);

  let muted = toRgb(walk({ l: dark ? 0.6 : 0.62, c: nc * 1.5, h: b.h }, toInk, reads));
  if (broken === 'muted') muted = N(dark ? 0.45 : 0.7);
  const alpha = broken === 'hairline' ? 0.02 : dark ? 0.16 : 0.12;
  const over = (bg) => ink.map((v, i) => Math.round(v * alpha + bg[i] * (1 - alpha)));

  // the accent is the brand, as given, whenever it can be. it moves only to be seen on a dark page, to stop passing
  // for the type, to carry the label real products put on that color, or to leave room for its own states
  const notes = [];
  const darkLabel = toRgb({ l: 0.2, c: Math.min(0.03, b.c * 0.25), h: b.h });
  const at = (c, l) => ({ ...c, l, h: warm(c.h0, c.warmFrom, l) });
  let a = { ...b, h0: b.h, warmFrom: b.l };
  const moved = [];                                                   // why the accent moved, step by step, for the note
  let last = toHex(brand);
  const because = (why) => { const now = toHex(toRgb(a)); if (now !== last) moved.push(why); last = now; };
  if (dark && !both(brand, 3)) a = walk(a, 0.005, (rgb) => both(rgb, 3.7)); // past the line, so its states have room
  because('it is seen');
  a = walk(a, dark ? -0.005 : 0.005, (rgb) => contrastRatio(rgb, ink) >= 1.5);
  because('it does not pass for the type');
  // the label: white if white reads at 4.5. where it falls short, dark, unless dark reads without room to spare
  // or a second measure says white is clearly the better read (reds, corals, mid blues). then the color is
  // darkened until white reads, which is what shipped products do with those hues
  const whiteReads = (rgb) => contrastRatio(WHITE, rgb) >= 4.5;
  const darkOn = (rgb) => contrastRatio(darkLabel, rgb);
  const whiteWins = (rgb) => lc(WHITE, rgb) - lc(darkLabel, rgb) >= WHITE_LEAD;
  if (!whiteReads(toRgb(a)) && (darkOn(toRgb(a)) < 5 || whiteWins(toRgb(a)))) {
    const d = walk(a, -0.005, whiteReads);
    if (!dark || both(toRgb(d), 3)) a = d; else if (darkOn(toRgb(a)) < 5) a = walk(a, 0.005, (rgb) => darkOn(rgb) >= 5);
  }
  because('its label reads');
  // hover and pressed step away from the page, unless that costs the label its contrast or hides the button.
  // each step has to be one the eye can see. if no step fits, the accent itself gives way a little until one does
  const out = dark ? 1 : -1, wasSeen = both(toRgb(a), 3);
  const solve = (c, force) => {
    const accent = toRgb(c), label = whiteReads(accent) ? WHITE : darkLabel, seen = both(accent, 3);
    if (!force && (contrastRatio(label, accent) < 4.5 || contrastRatio(accent, ink) < 1.5 || (wasSeen && !seen))) return null;
    const state = (step, k) => toRgb(at(c, c.l + step * k));
    const fits = (step) => { const h = state(step, 1), p = state(step, 2); return [h, p].every((x) => contrastRatio(label, x) >= 4.5 && (!seen || both(x, 3))) && apart(h, accent) >= STATE_STEP && apart(p, h) >= STATE_STEP; };
    const step = [0.05, 0.04, 0.03, 0.022].flatMap((z) => [z * out, -z * out]).find(fits) || (force ? 0.04 * out : null);
    return step === null ? null : { c, accent, label, seen, hover: state(step, 1), pressed: state(step, 2) };
  };
  let S = null;
  for (let i = 0; i <= 30 && !S; i++) S = solve(at(a, a.l + Math.ceil(i / 2) * 0.01 * (i % 2 ? -1 : 1)));
  if (!S) S = solve(a, true);                                          // nothing fits: keep it, and let the checks say so
  a = S.c;
  because('its hover and pressed steps have room');
  const { accent, seen } = S;
  let { label, hover, pressed } = S;
  if (broken === 'label') label = whiteReads(accent) ? darkLabel : WHITE;
  if (broken === 'states') hover = pressed = accent;
  if (toHex(accent) !== toHex(brand)) notes.push(`on a ${dark ? 'dark' : 'light'} page the accent is the brand moved from ${toHex(brand)} to ${toHex(accent)}, so ${moved.join(' and ')}. keep the brand itself for the logo and large shapes.`);

  // the brand's color as type. it has to read, and it has to not pass for secondary type
  let text = toRgb(walk({ l: dark ? Math.max(b.l, 0.7) : Math.min(b.l, 0.62), c: b.c, h: b.h, warmFrom: dark ? undefined : b.l }, toInk, (rgb) => reads(rgb) && apart(rgb, muted) >= 0.08));
  if (broken === 'text') text = brand;
  if (broken === 'chroma') text = ink;
  if (broken === 'link') text = muted;
  // a shape with no label on it (a bar, a switch, a swatch) needs an edge when the accent is too pale to be seen.
  // the edge is the accent's own color taken toward the ink until it is seen, never a gray box
  let edge = seen ? accent : toRgb(walk(a, toInk, (rgb) => both(rgb, 3)));
  if (broken === 'edge') edge = accent;

  // error is one fixed red, set darker for a reddish brand
  let error = toRgb(walk({ l: dark ? 0.72 : 0.58, c: 0.2, h: ERROR_HUE }, toInk, (rgb) => reads(rgb) && both(rgb, reddish ? 7 : 4.5) && apart(rgb, text) >= 0.08));
  // the focus ring sits 2 px off the control with the page showing between. where the accent is too pale for
  // that gap to be seen, the ring itself has to stand off from the accent
  let focus = reddish ? ink : text;                                    // a red focus ring would read as an error
  if (!seen && contrastRatio(focus, accent) < 3) {
    focus = toRgb(walk(toLch(focus), toInk, (rgb) => both(rgb, 3) && contrastRatio(rgb, accent) >= 3));
    if (contrastRatio(focus, accent) < 3) focus = ink;
  }
  if (broken === 'error') { error = text; errorSoft = soft; }
  if (broken === 'alarm') error = toRgb({ l: 0.62, c: 0.2, h: ERROR_HUE });
  if (broken === 'focus') focus = ground;
  if (broken === 'ring') focus = accent;
  if (reddish) notes.push('the brand is close to red, so color alone cannot tell an error from the brand. the error is set darker, a bad field keeps the plain fill, the focus ring is ink, and an error always carries a border, an icon or the word.');
  else if (alike) notes.push(`on a ${dark ? 'dark' : 'light'} page the soft fill behind a selected row and the pink behind a bad field would look alike for this brand, so a bad field keeps the plain fill. show the error with a border, an icon and the word.`);

  const tokens = {
    ground, surface, ink, 'ink-muted': muted, hairline: `rgba(${ink.join(', ')}, ${alpha})`,
    brand, accent, 'accent-ink': label, 'accent-hover': hover, 'accent-pressed': pressed, 'accent-edge': edge,
    'accent-text': text, 'accent-soft': soft, focus, error, 'error-soft': errorSoft,
  };
  const checks = [];
  const need = (name, got, min, max) => checks.push({ name, got: Math.round(got * 1000) / 1000, needs: max === undefined ? `${min} or more` : `${max} or less`, pass: max === undefined ? got >= min : got <= max });
  for (const [type, rgb, min] of [['ink', ink, 7], ['ink-muted', muted, 4.5], ['accent-text', text, 4.5], ['error', error, 4.5]])
    for (const [fill, bg] of [['ground', ground], ['surface', surface], ['accent-soft', soft], ['error-soft', errorSoft]]) need(`${type} on ${fill}`, contrastRatio(rgb, bg), min);
  need('label on accent', contrastRatio(label, accent), 4.5);
  need('label on accent-hover', contrastRatio(label, hover), 4.5);
  need('label on accent-pressed', contrastRatio(label, pressed), 4.5);
  need('accent-edge on ground', contrastRatio(edge, ground), 3);
  need('accent-edge on surface', contrastRatio(edge, surface), 3);
  need('accent told apart from ink', contrastRatio(accent, ink), 1.5);
  need('hover told apart from rest', apart(hover, accent), STATE_STEP);
  need('pressed told apart from hover', apart(pressed, hover), STATE_STEP);
  need('the button never fades into the page', seen ? Math.min(...[hover, pressed].flatMap((x) => [contrastRatio(x, ground), contrastRatio(x, surface)])) : 3, 3);
  need('focus ring on ground', contrastRatio(focus, ground), 3);
  need('focus ring on surface', contrastRatio(focus, surface), 3);
  need('focus ring told from the accent, itself or by the gap', seen ? Math.max(contrastRatio(focus, accent), Math.min(contrastRatio(accent, ground), contrastRatio(accent, surface))) : contrastRatio(focus, accent), 3);
  need('accent-soft stays quiet on ground', contrastRatio(soft, ground), 0, dark ? 1.6 : 1.25);
  need('hairline seen on ground', contrastRatio(over(ground), ground), 1.12);
  need('hairline seen on surface', contrastRatio(over(surface), surface), 1.12);
  need('error told apart from accent-text', apart(error, text), 0.05);
  need('error-soft told apart from accent-soft', apart(errorSoft, soft), 0.02);
  need('accent-text told apart from ink-muted', apart(text, muted), 0.08);
  need('accent-text keeps its color', toLch(text).c, Math.min(0.06, b.c * 0.5));
  return { tokens: Object.fromEntries(Object.entries(tokens).map(([k, v]) => [k, typeof v === 'string' ? v : toHex(v)])), checks, notes };
}

export function series(hex, n, dark = false) { // chart colors: the hue stepped by the golden angle, the one honest job for it
  const b = toLch(parseHex(hex)), out = [], notes = [];
  for (let i = 0, h = b.h; out.length < n && i < 60; i++, h = (h + GOLDEN_ANGLE) % 360) {
    const l = dark ? 0.74 : 0.62, hh = warm(h, YELLOW_L, l);          // a yellow this dark is drawn as amber, not olive
    const rgb = toRgb({ l, c: Math.min(Math.max(b.c, 0.09), 0.14), h: hh });
    const isRed = hueGap(hh, 27) < 22, isGreen = hueGap(hh, 145) < 22;
    if (out.some((o) => (isRed && o.green) || (isGreen && o.red))) { notes.push(`a ${isRed ? 'red' : 'green'} was skipped: it would sit beside ${isRed ? 'a green' : 'a red'}, the pair color blind people cannot split`); continue; }
    if (out.some((o) => apart(o.rgb, rgb) < 0.06)) continue;           // too close to one already taken
    out.push({ rgb, red: isRed, green: isGreen });
  }
  return { colors: out.map((o) => toHex(o.rgb)), notes: [...new Set(notes)] };
}

export function system(hex, opts = {}) {
  const brand = parseHex(hex), b = toLch(brand);
  if (b.c < MIN_CHROMA) throw new Error(`${toHex(brand)} has almost no color in it (chroma ${(Math.floor(b.c * 1000) / 1000).toFixed(3)}, it needs ${MIN_CHROMA}). a gray, a black or a white gives nothing to build from. pick a color.`);
  const light = theme(brand, false, !!opts.tinted, opts.broken), dark = theme(brand, true, !!opts.tinted, opts.broken);
  return { status: 'proposed', brand: toHex(brand), direction: opts.tinted ? 'tinted' : 'ink', light, dark, notes: [...new Set([...light.notes, ...dark.notes])] };
}

// ---- the golden ratio color method, kept as it is usually shown: four colors, in hsb
export function rgbToHsb([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d !== 0) { h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
  return { h: (Math.round(h * 2) / 2) % 360, s: max === 0 ? 0 : Math.round((d / max) * 100), b: Math.round((max / 255) * 100) };
}
export function hsbToRgb({ h, s, b }) {
  const v = (b / 100) * 255, c = v * (s / 100), m = v - c, x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  return [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h / 60) % 6].map((n) => Math.round(n + m));
}
export function reel(hex, accentBrightness) {
  const rgb = parseHex(hex), m = rgbToHsb(rgb);
  if (m.s < 5 || m.b < 10) throw new Error(`${toHex(rgb)} has no hue to turn (saturation ${m.s}, brightness ${m.b}). pick a color.`);
  if (accentBrightness !== undefined && !(Number.isFinite(accentBrightness) && accentBrightness >= 0 && accentBrightness <= 100)) throw new Error('--accent-brightness takes a number from 0 to 100');
  const hsb = {
    main: m,
    accent: { h: (Math.round((m.h - 137.5 + 360) * 2) / 2) % 360, s: m.s, b: accentBrightness === undefined ? m.b : Math.round(accentBrightness) },
    complementary: { h: m.h, s: Math.round(m.s * 0.382), b: 81 },
    contrast: { h: m.h, s: m.s, b: Math.round(m.b * 0.382) },
  };
  return Object.fromEntries(Object.entries(hsb).map(([k, v]) => [k, { hex: k === 'main' ? toHex(rgb) : toHex(hsbToRgb(v)), ...v }]));
}

// ---- output
const TOKENS = ['ground', 'surface', 'ink', 'ink-muted', 'hairline', 'brand', 'accent', 'accent-ink', 'accent-hover', 'accent-pressed', 'accent-edge', 'accent-text', 'accent-soft', 'focus', 'error', 'error-soft'];
function render(y, mode, extra) {
  if (mode === 'json') return JSON.stringify({ ...y, ...extra }, null, 2);
  const block = (t, pad) => TOKENS.map((k) => `${pad}--${k}: ${t.tokens[k]};`).join('\n');
  if (mode === 'css') {
    const ser = (list, pad) => (list ? '\n' + list.map((c, i) => `${pad}--series-${i + 1}: ${c};`).join('\n') : '');
    const l = block(y.light, '  ') + ser(extra && extra.series.light, '  '), d = (pad) => block(y.dark, pad) + ser(extra && extra.series.dark, pad);
    return `/* proposed, from ${y.brand}, ${y.direction} */\n:root {\n${l}\n}\n@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n${d('    ')}\n  }\n}\n:root[data-theme="dark"] {\n${d('  ')}\n}`;
  }
  const lines = [`proposed, from ${y.brand}, ${y.direction}`, '', `${''.padEnd(16)}${'light'.padEnd(26)}dark`];
  for (const k of TOKENS) lines.push(`${k.padEnd(16)}${y.light.tokens[k].padEnd(26)}${y.dark.tokens[k]}`);
  for (const [name, t] of [['light', y.light], ['dark', y.dark]]) {
    const bad = t.checks.filter((c) => !c.pass);
    lines.push('', `${name}: ${t.checks.length - bad.length} of ${t.checks.length} checks pass`);
    for (const c of bad) lines.push(`  FAIL ${c.name}: ${c.got}, needs ${c.needs}`);
  }
  if (extra && extra.series) lines.push('', `chart series, light: ${extra.series.light.join(' ')}`, `chart series, dark:  ${extra.series.dark.join(' ')}`);
  for (const n of [...y.notes, ...((extra && extra.seriesNotes) || [])]) lines.push('', `note: ${n}`);
  return lines.join('\n');
}
function renderReel(r) {
  return ['the four colors of the golden ratio method, as the method is usually shown. a poster palette, not a ui system.', '', ...Object.entries(r).map(([k, c]) => `${k.padEnd(14)} ${c.hex}   h ${String(c.h).padStart(5)}  s ${String(c.s).padStart(3)}  b ${String(c.b).padStart(3)}`)].join('\n');
}

const USAGE = 'usage: node palette.mjs <hex> [--tinted] [--series N] [--css | --json]\n       node palette.mjs <hex> --reel [--accent-brightness N]\n       node palette.mjs --self-test';
function main(argv, io = console) {
  if (argv.length === 1 && argv[0] === '--self-test') return selfTest();
  if (argv.includes('--help') || argv.includes('-h')) { io.log(USAGE); return 0; }
  const num = (v, re) => (v !== undefined && re.test(v) ? Number(v) : NaN);
  let hex, mode, tinted = false, n, isReel = false, ab;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--css' || a === '--json') { if (mode) { io.error('--css or --json, not both'); return 2; } mode = a.slice(2); }
    else if (a === '--tinted') tinted = true;
    else if (a === '--reel') isReel = true;
    else if (a === '--series') { if (n !== undefined) { io.error('--series once'); return 2; } n = num(argv[++i], /^\d$/); if (!(n >= 1 && n <= 6)) { io.error('--series takes a whole number from 1 to 6'); return 2; } }
    else if (a === '--accent-brightness') { ab = num(argv[++i], /^\d{1,3}(\.\d+)?$/); if (!(ab >= 0 && ab <= 100)) { io.error('--accent-brightness takes a number from 0 to 100'); return 2; } }
    else if (a.startsWith('-')) { io.error(`unknown option ${a}`); return 2; }
    else if (hex === undefined) hex = a;
    else { io.error('one color at a time'); return 2; }
  }
  if (hex === undefined) { io.error(USAGE); return 2; }
  if (!isReel && ab !== undefined) { io.error('--accent-brightness goes with --reel'); return 2; }
  if (isReel && (tinted || n || mode)) { io.error('--reel prints the four colors only, it takes no other option but --accent-brightness'); return 2; }
  try {
    if (isReel) { io.log(renderReel(reel(hex, ab))); return 0; }
    const y = system(hex, { tinted });
    let extra;
    if (n) { const l = series(hex, n, false), d = series(hex, n, true); extra = { series: { light: l.colors, dark: d.colors }, seriesNotes: l.notes }; }
    io.log(render(y, mode || 'table', extra));
    return y.light.checks.concat(y.dark.checks).every((c) => c.pass) ? 0 : 1;
  } catch (e) { io.error(e.message); return 2; }
}
// ---- end of the part a page can load

function selfTest() {
  let failed = 0;
  const check = (label, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    if (!ok) failed++;
    console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${ok ? '' : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  };
  const throws = (label, fn, part) => { let m = null; try { fn(); } catch (e) { m = e.message; } check(label, m !== null && m.includes(part), true); };
  const fails = (y) => [...y.light.checks.map((c) => ({ ...c, t: 'light' })), ...y.dark.checks.map((c) => ({ ...c, t: 'dark' }))].filter((c) => !c.pass);

  // color math
  check('hex round trip', toHex(parseHex('#0a1B2c')), '#0A1B2C');
  check('three digit hex, no hash', toHex(parseHex('f00')), '#FF0000');
  for (const h of ['#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#00B2A9', '#FFFFFF', '#000000', '#808080', '#F5DF75', '#65266E']) check(`${h} survives oklch and back`, toHex(toRgb(toLch(parseHex(h)))), h);
  check('white is lightness 1 and has no chroma', [Math.round(toLch(WHITE).l * 1000), Math.round(toLch(WHITE).c * 1000)], [1000, 0]);
  check('a color no screen can show is pulled back in, hue kept', Math.round(hueGap(toLch(toRgb({ l: 0.6, c: 0.4, h: 150 })).h, 150)) <= 3, true);
  check('black on white is 21 to 1', Math.round(contrastRatio([0, 0, 0], WHITE)), 21);
  check('a color against itself is 1', contrastRatio([10, 20, 30], [10, 20, 30]), 1);
  // the system on colors picked to be hard
  const teal = system('#00B2A9');
  check('ink: a white page, near black type', [teal.light.tokens.ground, teal.light.tokens.ink], ['#FFFFFF', '#161616']);
  check('the brand is kept as given in both themes', [teal.light.tokens.brand, teal.dark.tokens.brand], ['#00B2A9', '#00B2A9']);
  check('a teal stays the exact brand, with a dark label, and nothing is moved', [teal.light.tokens.accent, teal.dark.tokens.accent, contrastRatio(parseHex(teal.light.tokens['accent-ink']), parseHex('#00B2A9')) >= 5, teal.notes], ['#00B2A9', '#00B2A9', true, []]);
  check('an orange stays the exact brand too', system('#FF6B00').light.tokens.accent, '#FF6B00');
  const mid = system('#5A7E75');
  check('the narrow band where neither label is comfortable: darkened until white reads, and it says so', [mid.light.tokens['accent-ink'], contrastRatio(WHITE, parseHex(mid.light.tokens.accent)) >= 4.5, mid.notes.length > 0, mid.light.tokens.brand], ['#FFFFFF', true, true, '#5A7E75']);
  const blue = system('#1717DA');
  check('a strong blue is the accent untouched on a light page', [blue.light.tokens.accent, blue.light.notes], ['#1717DA', []]);
  check('and is lifted on a dark page so it is seen', contrastRatio(parseHex(blue.dark.tokens.accent), parseHex(blue.dark.tokens.ground)) >= 3, true);
  const yellow = system('#FFD60A');
  check('a yellow stays yellow with a dark label', [yellow.light.tokens.accent, contrastRatio(parseHex(yellow.light.tokens['accent-ink']), parseHex('#FFD60A')) >= 7], ['#FFD60A', true]);
  const ye = toLch(parseHex(yellow.light.tokens['accent-edge']));
  check('and its edge is its own color taken darker until it is seen, an amber, never a gray box', [contrastRatio(parseHex(yellow.light.tokens['accent-edge']), WHITE) >= 3, ye.c > 0.1, ye.h < 90], [true, true, true]);
  check('no brand gets a gray edge', ['#FFD60A', '#F5DF75', '#00B2A9', '#26CE5A', '#5AC8FA', '#F5FFD2'].every((h) => toLch(parseHex(system(h).light.tokens['accent-edge'])).c > 0.04), true);
  const yt = toLch(parseHex(yellow.light.tokens['accent-text']));
  check('yellow as type turns toward orange, not olive', [yt.h < 90, yt.c > 0.1], [true, true]);
  const red = system('#FF3B30');
  check('a red brand: the error is darker, a bad field keeps the plain fill, the focus ring is ink, and a note says why', [red.light.tokens.error !== teal.light.tokens.error, red.light.tokens['error-soft'] === red.light.tokens.ground, red.light.tokens.focus === red.light.tokens.ink, red.notes.some((n) => n.includes('close to red'))], [true, true, true, true]);
  check('a red, a pink and a mid blue carry a white label, the color darkened a little until it reads, and it says so', ['#FF3B30', '#EC4899', '#657FF1'].map((h) => { const y = system(h), t = y.light.tokens; return [t['accent-ink'], contrastRatio(WHITE, parseHex(t.accent)) >= 4.5, toLch(parseHex(h)).l - toLch(parseHex(t.accent)).l < 0.08, t.brand === h, y.notes.some((n) => n.includes('moved from'))]; }), Array(3).fill(['#FFFFFF', true, true, true, true]));
  check('a sky, a lime, a mint and a coral keep a dark label and stay the exact brand', ['#5AC8FA', '#58CC02', '#14B8A6', '#FF5A5F'].map((h) => { const t = system(h).light.tokens; return [t.accent, t['accent-ink'] !== '#FFFFFF']; }), ['#5AC8FA', '#58CC02', '#14B8A6', '#FF5A5F'].map((h) => [h, true]));
  const ochre = system('#937834'), violet = system('#645671');
  check('a color that is not red is never told it is close to red', [ochre.notes.some((n) => n.includes('close to red')), violet.notes.some((n) => n.includes('close to red')), violet.notes.some((n) => n.includes('look alike'))], [false, false, true]);
  const far = (h, k) => { const t = system(h).light.tokens; return apart(parseHex(t[k]), parseHex(k === 'accent-hover' ? t.accent : t['accent-hover'])) >= 0.02; };
  check('hover and pressed are each a step the eye can see', ['#00B2A9', '#FFD60A', '#1717DA', '#FF3B30', '#5A7E75'].map((h) => [far(h, 'accent-hover'), far(h, 'accent-pressed')]), Array(5).fill([true, true]));
  const fy = system('#F5DF75').light.tokens, yp = toLch(parseHex(fy['accent-pressed']));
  check('a pale yellow pressed is still a yellow, not an olive', [yp.h < toLch(parseHex('#F5DF75')).h, yp.c > 0.1], [true, true]);
  check('where the accent is too pale for the gap, the focus ring stands off from the accent itself', ['#FFD60A', '#F5DF75', '#F5FFD2'].every((h) => { const t = system(h).light.tokens; return contrastRatio(parseHex(t.focus), parseHex(t.accent)) >= 3; }), true);
  const link = system('#7D657E').light.tokens;
  check('a dusty brand as type is not mistaken for secondary type', apart(parseHex(link['accent-text']), parseHex(link['ink-muted'])) >= 0.08, true);
  check('on a dark page the pressed button is still seen', contrastRatio(parseHex(blue.dark.tokens['accent-pressed']), parseHex(blue.dark.tokens.ground)) >= 3, true);
  check('on a light page they go darker', toLch(parseHex(blue.light.tokens['accent-pressed'])).l < toLch(parseHex(blue.light.tokens.accent)).l, true);
  check('error is the same fixed red for unrelated brands', [system('#1717DA').light.tokens.error, system('#26CE5A').light.tokens.error], [teal.light.tokens.error, teal.light.tokens.error]);
  const tinted = system('#00B2A9', { tinted: true });
  check('tinted: the page carries a trace of the hue, 0.01 chroma at most', [tinted.light.tokens.ground !== '#FFFFFF', toLch(parseHex(tinted.light.tokens.surface)).c <= 0.0105], [true, true]);
  check('dark is its own page, not the light one flipped', [toLch(parseHex(teal.dark.tokens.ground)).l < 0.2, toLch(parseHex(teal.dark.tokens.surface)).l > toLch(parseHex(teal.dark.tokens.ground)).l], [true, true]);
  check('the same color gives the same system twice', JSON.stringify(system('#369EDB')), JSON.stringify(system('#369EDB')));
  check('the output is marked proposed', teal.status, 'proposed');
  for (const h of ['#FFFFF0', '#1A1818', '#1A0505', '#808080', '#FFFFFF', '#000', '#F2F0EE', '#808A80']) throws(`${h} is refused, too little color`, () => system(h), 'almost no color');
  for (const h of ['#5C0A0A', '#F5DF75', '#26CE5A', '#FF3B30', '#00B2A9', '#1717DA', '#FFD60A', '#0A1F5C', '#FF00FF', '#00FFFF', '#7CC815', '#000012', '#000009', '#0A0030', '#FCEACF', '#FC091B', '#5A7E75', '#F5FFD2']) for (const t of [false, true]) check(`${h}${t ? ' tinted' : ''}: every check passes, light and dark`, fails(system(h, { tinted: t })).map((c) => `${c.t} ${c.name} ${c.got}`), []);

  // the checks have to be able to fail: break one step of the engine, the matching check must go red
  const onEvery = (type) => ['ground', 'surface', 'accent-soft', 'error-soft'].map((fill) => `${type} on ${fill}`);
  const mutations = { ink: onEvery('ink'), muted: onEvery('ink-muted'), alarm: onEvery('error'), label: 'label on accent', edge: 'accent-edge on', text: onEvery('accent-text'), chroma: 'accent-text keeps its color', hairline: 'hairline seen', soft: 'accent-soft stays quiet', states: 'hover told apart', focus: 'focus ring on', ring: 'focus ring told from the accent', link: 'accent-text told apart from ink-muted', error: 'error told apart from accent-text' };
  const probes = ['#FFD60A', '#F5DF75', '#00B2A9', '#26CE5A', '#1717DA', '#FF3B30'];
  for (const [step, names] of Object.entries(mutations)) {
    const red2 = probes.flatMap((h) => fails(system(h, { broken: step })));
    for (const name of [names].flat()) check(`broken on purpose (${step}): "${name}" goes red`, red2.some((c) => c.name.startsWith(name)), true);
  }

  // a sweep of colors nobody picked
  let seed = 618033, swept = 0, refused = 0, ran = 0; const bad = [];
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8;
  const N = Number(process.env.PALETTE_SWEEP) || 1500;
  const picks = [];
  for (let i = 0; i < N; i++) picks.push('#' + (next() & 0xffffff).toString(16).padStart(6, '0'));
  for (let r = 0; r < 256; r += 17) for (let g = 0; g < 256; g += 17) for (let b2 = 0; b2 < 256; b2 += 17) picks.push(toHex([r, g, b2])); // and an even grid, corners included
  for (const hex of picks) {
    for (const t of [false, true]) {
      let y; try { y = system(hex, { tinted: t }); } catch { refused++; continue; }
      swept++; ran += y.light.checks.length + y.dark.checks.length;
      for (const c of fails(y)) bad.push(`${hex}${t ? ' tinted' : ''} ${c.t} ${c.name} ${c.got}`);
    }
  }
  check(`sweep: ${ran} checks over ${swept} systems from ${N} random colors and a grid of 4096, light and dark (${refused} refused for too little color)`, bad.slice(0, 6), []);
  if (bad.length) console.log(`      ${bad.length} failing checks in all`);

  // chart series
  const s5 = series('#00B2A9', 5);
  check('five chart colors, all different, the first on the brand hue', [s5.colors.length, new Set(s5.colors).size, hueGap(toLch(parseHex(s5.colors[0])).h, toLch(parseHex('#00B2A9')).h) < 4], [5, 5, true]);
  const amber = toLch(parseHex(series('#F5DF75', 4).colors[0]));
  check('a yellow in a chart is drawn as an amber, not an olive', [amber.h < 90, amber.c > 0.09], [true, true]);
  check('chart colors sit at one lightness', s5.colors.every((c) => Math.abs(toLch(parseHex(c)).l - 0.62) < 0.03), true);
  const reds = (list) => list.some((c) => hueGap(toLch(parseHex(c)).h, 27) < 18), greens = (list) => list.some((c) => hueGap(toLch(parseHex(c)).h, 145) < 18);
  let pair = 0, close = 0, short = 0;
  for (let h = 0; h < 360; h += 7) for (const d of [false, true]) {
    const c = series(toHex(toRgb({ l: 0.6, c: 0.15, h })), 6, d).colors;
    if (reds(c) && greens(c)) pair++;
    if (c.length < 6) short++;
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) if (apart(parseHex(c[i]), parseHex(c[j])) < 0.055) close++;
  }
  check('six chart colors from any hue: all six come out, no red beside a green, no two alike', [short, pair, close], [0, 0, 0]);

  // the golden ratio method, as usually shown
  const r = reel('#00B2A9', 95);
  check('the reel: #00B2A9 gives #F29F00, #80CFCB, #004541', [r.accent.hex, r.complementary.hex, r.contrast.hex], ['#F29F00', '#80CFCB', '#004541']);
  check('the reel: hue 177 turns to 39.5, and wraps under zero', [r.accent.h, reel('#FF0000').accent.h], [39.5, 222.5]);
  throws('the reel refuses a gray', () => reel('#808080'), 'no hue');

  // the command line
  const run = (...argv) => { const io = { out: [], err: [], log(m) { this.out.push(m); }, error(m) { this.err.push(m); } }; const code = main(argv, io); return { code, out: io.out.join('\n'), err: io.err.join('\n') }; };
  check('a color alone exits 0 with both themes', [run('#00B2A9').code, (run('#00B2A9').out.match(/35 of 35 checks pass/g) || []).length], [0, 2]);
  check('--css has a light block and two dark ones (the system setting and a data-theme hook), 16 tokens each', [(run('#00B2A9', '--css').out.match(/^\s+--/gm) || []).length, run('#00B2A9', '--css').out.includes(':root[data-theme="dark"]')], [48, true]);
  check('--series with --css writes the series into every block', (run('#00B2A9', '--series', '3', '--css').out.match(/--series-3/g) || []).length, 3);
  check('--json parses back and is proposed', JSON.parse(run('#00B2A9', '--tinted', '--json').out).direction, 'tinted');
  check('--series 4 prints four colors per theme', run('#00B2A9', '--series', '4').out.split('\n').filter((l) => l.startsWith('chart series')).map((l) => l.split('#').length - 1), [4, 4]);
  check('--help prints usage and exits 0, and -x is an unknown option', [run('--help').code, run('--help').out.startsWith('usage:'), run('#00B2A9', '-x').err], [0, true, 'unknown option -x']);
  check('--self-test next to anything else is not run as a self test', run('#00B2A9', '--self-test').code, 2);
  check('--reel prints the four colors and says it is not a ui system', [run('#00B2A9', '--reel', '--accent-brightness', '95').out.includes('#F29F00'), run('#00B2A9', '--reel').out.includes('not a ui system')], [true, true]);
  check('no arguments prints usage and exits 2', [run().code, run().err.startsWith('usage:')], [2, true]);
  check('refused and malformed input exits 2 with nothing on stdout', ['#808080', 'teal', '#12345', '#00B2A9FF', ''].map((v) => { const x = run(v); return [x.code, x.out]; }), Array(5).fill([2, '']));
  check('bad option combinations exit 2', [run('#00B2A9', '--css', '--json').code, run('#00B2A9', '#FF0000').code, run('#00B2A9', '--neon').code, run('#00B2A9', '--series').code, run('#00B2A9', '--series', '0').code, run('#00B2A9', '--series', '7').code, run('#00B2A9', '--series', '2.5').code, run('#00B2A9', '--series', '2', '--series', '3').code, run('#00B2A9', '--accent-brightness', '50').code, run('#00B2A9', '--reel', '--css').code, run('#00B2A9', '--reel', '--accent-brightness', '').code, run('#00B2A9', '--reel', '--accent-brightness', '0x5f').code], Array(12).fill(2));

  console.log(failed ? `${failed} failed` : 'all passed');
  return failed ? 1 : 0;
}

import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
