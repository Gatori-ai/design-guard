// A small CSS reader: rules, declarations, colors and a cascade close enough to a browser's to say
// which font, alignment, corner and shadow each element ends up with. Approximate on purpose:
// when it cannot tell, it stays quiet.
import { lineCounter, isEl, kids, walk, classes } from './html.mjs';

// ---------- colors ----------

const NAMES = { white: 'ffffff', black: '000000', gray: '808080', grey: '808080', silver: 'c0c0c0', lightgray: 'd3d3d3', lightgrey: 'd3d3d3', darkgray: 'a9a9a9', dimgray: '696969', gainsboro: 'dcdcdc', whitesmoke: 'f5f5f5', red: 'ff0000', blue: '0000ff', green: '008000', purple: '800080', indigo: '4b0082', violet: 'ee82ee', blueviolet: '8a2be2', rebeccapurple: '663399', mediumpurple: '9370db', slateblue: '6a5acd', mediumslateblue: '7b68ee', royalblue: '4169e1', dodgerblue: '1e90ff', navy: '000080', teal: '008080', orange: 'ffa500', yellow: 'ffff00', pink: 'ffc0cb', hotpink: 'ff69b4', magenta: 'ff00ff', fuchsia: 'ff00ff', cyan: '00ffff', aqua: '00ffff', ivory: 'fffff0', beige: 'f5f5dc', snow: 'fffafa', aliceblue: 'f0f8ff', ghostwhite: 'f8f8ff', lavender: 'e6e6fa' };
const COLOR_TOKEN = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\([^)]*\)|\b[a-z]+\b/gi;

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((x) => Math.round(x * 255));
}

export function parseColor(input) {
  if (!input) return null;
  const s = String(input).trim().toLowerCase();
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (NAMES[s]) return parseColor('#' + NAMES[s]);
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
  }
  m = s.match(/^(rgba?|hsla?)\(([^)]*)\)$/);
  if (m) {
    const parts = m[2].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3 || parts.some((p) => !/^-?[\d.]+(%|deg)?$/.test(p))) return null;
    const num = (p, scale) => (p.endsWith('%') ? parseFloat(p) / 100 * scale : parseFloat(p));
    const a = parts[3] === undefined ? 1 : Math.max(0, Math.min(1, num(parts[3], 1)));
    if (m[1].startsWith('rgb')) return { r: num(parts[0], 255), g: num(parts[1], 255), b: num(parts[2], 255), a };
    const [r, g, b] = hslToRgb(parseFloat(parts[0]), num(parts[1], 1) > 1 ? num(parts[1], 1) / 100 : num(parts[1], 1), num(parts[2], 1) > 1 ? num(parts[2], 1) / 100 : num(parts[2], 1));
    return { r, g, b, a };
  }
  return null;
}

// Every color written in a value, in order.
export function colorsIn(value) {
  const out = [];
  for (const m of String(value).matchAll(COLOR_TOKEN)) { const c = parseColor(m[0]); if (c) out.push(c); }
  return out;
}

export function hsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

export const hex = (c) => '#' + [c.r, c.g, c.b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
export const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });

function luminance(c) {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// ---------- parsing ----------

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
}

// Split on a separator that sits outside brackets and quotes.
export function splitTop(s, sep) {
  const out = [];
  let depth = 0, quote = '', start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) { if (ch === quote && s[i - 1] !== '\\') quote = ''; continue; }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === sep && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out;
}

function declarations(body, at, lineAt, lineOffset) {
  const out = [];
  let pos = 0;
  for (const part of splitTop(body.replace(/\{[^{}]*\}/g, (b) => b.replace(/[^\n]/g, ' ')), ';')) {
    const colon = part.indexOf(':');
    if (colon > 0) {
      const prop = part.slice(0, colon).trim().toLowerCase();
      let value = part.slice(colon + 1).trim();
      const important = /!important\s*$/i.test(value);
      if (important) value = value.replace(/\s*!important\s*$/i, '');
      if (/^[-a-z0-9_]+$/i.test(prop) && value) out.push({ prop, value, important, line: lineAt(at + pos + part.search(/\S/)) + lineOffset });
    }
    pos += part.length + 1;
  }
  return out;
}

// Rules a wide screen gets. A block for narrow screens, print or a reader's settings is left out.
function mediaApplies(query) {
  const q = query.toLowerCase();
  if (/max-width|print|prefers-|orientation|hover|pointer/.test(q)) return false;
  return true;
}

export function parseCss(text, file = '', lineOffset = 0) {
  const src = stripComments(text);
  const lineAt = lineCounter(src);
  const rules = [];
  let keyframes = false;

  function block(start, end) {
    let i = start;
    while (i < end) {
      let j = i, depth = 0, quote = '';
      for (; j < end; j++) {
        const ch = src[j];
        if (quote) { if (ch === quote && src[j - 1] !== '\\') quote = ''; continue; }
        if (ch === '"' || ch === "'") quote = ch;
        else if (ch === '(') depth++;
        else if (ch === ')') depth--;
        else if (depth === 0 && (ch === '{' || ch === ';' || ch === '}')) break;
      }
      if (j >= end) break;
      if (src[j] !== '{') { i = j + 1; continue; }
      const prelude = src.slice(i, j).trim();
      let k = j + 1, d = 1;
      for (; k < end && d > 0; k++) { if (src[k] === '{') d++; else if (src[k] === '}') d--; }
      const bodyStart = j + 1, bodyEnd = d === 0 ? k - 1 : end;
      if (prelude.startsWith('@')) {
        const name = prelude.slice(1).split(/[\s(]/)[0].toLowerCase();
        if (name === 'media') { if (mediaApplies(prelude)) block(bodyStart, bodyEnd); }
        else if (name === 'supports' || name === 'layer') block(bodyStart, bodyEnd);
        else if (name.endsWith('keyframes')) keyframes = true;
      } else if (prelude) {
        rules.push({ selectors: splitTop(prelude, ',').map((s) => s.trim()).filter(Boolean), decls: declarations(src.slice(bodyStart, bodyEnd), bodyStart, lineAt, lineOffset), line: lineAt(i + src.slice(i, j).search(/\S/)) + lineOffset, file });
      }
      i = k;
    }
  }
  block(0, src.length);
  return { rules, keyframes };
}

export function parseInline(style, line, file) {
  return declarations(style, 0, () => line, 0).map((d) => ({ ...d, file }));
}

// ---------- selectors ----------

const STATE = new Set(['hover', 'focus', 'active', 'focus-visible', 'focus-within', 'visited', 'checked', 'disabled', 'target', 'open']);
const STRUCT = new Set(['first-child', 'last-child', 'only-child', 'root', 'link', 'any-link', 'first-of-type', 'last-of-type']);

// One selector becomes a list of steps, read right to left. Returns null when the selector uses
// something this reader does not handle; such a rule is skipped.
export function parseSelector(text) {
  const steps = [];
  let state = false;
  const tokens = text.replace(/\s*([>+~])\s*/g, ' $1 ').trim().split(/\s+(?![^(\[]*[)\]])/);
  let comb = ' ';
  for (const tok of tokens) {
    if (tok === '>' || tok === '+' || tok === '~') { comb = tok; continue; }
    const step = { comb, tag: '', id: '', classes: [], attrs: [], pseudo: [] };
    let rest = tok;
    const lead = rest.match(/^(\*|[a-zA-Z][\w-]*)/);
    if (lead) { step.tag = lead[1] === '*' ? '' : lead[1].toLowerCase(); rest = rest.slice(lead[0].length); }
    while (rest) {
      let m;
      if ((m = rest.match(/^\.((?:\\.|[\w-])+)/))) step.classes.push(m[1].replace(/\\/g, ''));
      else if ((m = rest.match(/^#([\w-]+)/))) step.id = m[1];
      else if ((m = rest.match(/^\[\s*([\w-]+)\s*(?:([~|^$*]?=)\s*["']?([^"'\]]*)["']?\s*)?\]/))) step.attrs.push({ name: m[1].toLowerCase(), op: m[2], value: m[3] });
      else if ((m = rest.match(/^::[\w-]+(\([^)]*\))?/))) return null;
      else if ((m = rest.match(/^:([\w-]+)(\(([^)]*)\))?/))) {
        const name = m[1].toLowerCase();
        if (['before', 'after', 'first-line', 'first-letter', 'placeholder', 'selection'].includes(name)) return null;
        if (STATE.has(name)) state = true;
        else if (name === 'nth-child' && /^(\d+|odd|even)$/.test((m[3] || '').trim())) step.pseudo.push({ name, arg: m[3].trim() });
        else if (STRUCT.has(name)) step.pseudo.push({ name });
        else return null;
      } else return null;
      rest = rest.slice(m[0].length);
    }
    steps.push(step);
    comb = ' ';
  }
  if (!steps.length) return null;
  const spec = steps.reduce((s, st) => s + (st.id ? 10000 : 0) + (st.classes.length + st.attrs.length + st.pseudo.length) * 100 + (st.tag ? 1 : 0), 0);
  return { steps, state, spec };
}

function stepMatches(el, step) {
  if (step.tag && el.tag !== step.tag) return false;
  if (step.id && el.attrs.id !== step.id) return false;
  if (step.classes.length) { const cls = classes(el); for (const c of step.classes) if (!cls.includes(c)) return false; }
  for (const a of step.attrs) {
    const v = el.attrs[a.name];
    if (v === undefined) return false;
    if (a.op === '=' && v !== a.value) return false;
    if (a.op === '~=' && !v.split(/\s+/).includes(a.value)) return false;
    if (a.op === '^=' && !v.startsWith(a.value)) return false;
    if (a.op === '$=' && !v.endsWith(a.value)) return false;
    if (a.op === '*=' && !v.includes(a.value)) return false;
    if (a.op === '|=' && v !== a.value && !v.startsWith(a.value + '-')) return false;
  }
  for (const p of step.pseudo) {
    const sibs = el.parent ? kids(el.parent) : [el];
    const idx = sibs.indexOf(el);
    if (p.name === 'root' && el.tag !== 'html') return false;
    if (p.name === 'first-child' && idx !== 0) return false;
    if (p.name === 'last-child' && idx !== sibs.length - 1) return false;
    if (p.name === 'only-child' && sibs.length !== 1) return false;
    if (p.name === 'first-of-type' && sibs.find((s) => s.tag === el.tag) !== el) return false;
    if (p.name === 'last-of-type' && sibs.filter((s) => s.tag === el.tag).pop() !== el) return false;
    if (p.name === 'nth-child') {
      if (p.arg === 'odd' ? idx % 2 !== 0 : p.arg === 'even' ? idx % 2 !== 1 : idx + 1 !== Number(p.arg)) return false;
    }
  }
  return true;
}

export function matches(el, steps, at = steps.length - 1) {
  if (!stepMatches(el, steps[at])) return false;
  if (at === 0) return true;
  const comb = steps[at].comb;
  if (comb === '>') return isEl(el.parent) && el.parent.tag !== '#root' && matches(el.parent, steps, at - 1);
  if (comb === '+' || comb === '~') {
    const sibs = el.parent ? kids(el.parent) : [];
    const idx = sibs.indexOf(el);
    if (comb === '+') return idx > 0 && matches(sibs[idx - 1], steps, at - 1);
    return sibs.slice(0, idx).some((s) => matches(s, steps, at - 1));
  }
  for (let p = el.parent; p && p.tag !== '#root'; p = p.parent) if (matches(p, steps, at - 1)) return true;
  return false;
}

// ---------- utility classes ----------
// Many machine-made pages are styled with utility class names in the markup and carry no CSS
// of their own. These are the names that map to the habits the check looks for.

const TW_HUE = { purple: '#a855f7', violet: '#8b5cf6', indigo: '#6366f1', blue: '#3b82f6', fuchsia: '#d946ef', pink: '#ec4899', sky: '#0ea5e9', cyan: '#06b6d4', teal: '#14b8a6', emerald: '#10b981', green: '#22c55e', rose: '#f43f5e', red: '#ef4444', orange: '#f97316', amber: '#f59e0b', yellow: '#eab308', slate: '#64748b', gray: '#6b7280' };
const TW_RADIUS = { rounded: 4, 'rounded-md': 6, 'rounded-lg': 8, 'rounded-xl': 12, 'rounded-2xl': 16, 'rounded-3xl': 24, 'rounded-full': 9999 };
const TW_SHADOW = { shadow: '0 1px 3px rgba(0,0,0,.1)', 'shadow-md': '0 4px 6px rgba(0,0,0,.1)', 'shadow-lg': '0 10px 15px rgba(0,0,0,.1)', 'shadow-xl': '0 20px 25px rgba(0,0,0,.1)', 'shadow-2xl': '0 25px 50px rgba(0,0,0,.25)' };
const TW_SIZE = { 'text-xs': 12, 'text-sm': 14, 'text-base': 16, 'text-lg': 18, 'text-xl': 20, 'text-2xl': 24, 'text-3xl': 30, 'text-4xl': 36, 'text-5xl': 48, 'text-6xl': 60, 'text-7xl': 72 };

export function utilityDecls(el) {
  const out = [];
  const hover = [];
  const stops = [];
  let gradient = false;
  const add = (prop, value) => out.push({ prop, value, line: el.line, utility: true });
  const list = classes(el);
  // Classes for wider screens are read last, so the desktop layout wins.
  const ordered = [...list.filter((c) => !/^(sm|md|lg|xl|2xl):/.test(c)), ...list.filter((c) => /^(sm|md|lg|xl|2xl):/.test(c))];
  for (const raw of ordered) {
    if (/^hover:scale-1(0[1-9]|10)$/.test(raw)) { hover.push({ prop: 'transform', value: `scale(${Number(raw.split('-')[1]) / 100})`, line: el.line }); continue; }
    const c = raw.replace(/^(sm|md|lg|xl|2xl):/, '');
    if (c.includes(':')) continue;
    let m;
    if (c === 'text-center' || c === 'text-left' || c === 'text-right') add('text-align', c.slice(5));
    else if (c in TW_RADIUS) add('border-radius', TW_RADIUS[c] + 'px');
    else if (c in TW_SHADOW) add('box-shadow', TW_SHADOW[c]);
    else if (c === 'shadow-none') add('box-shadow', 'none');
    else if (c in TW_SIZE) add('font-size', TW_SIZE[c] + 'px');
    else if (/^backdrop-blur(-(sm|md|lg|xl|2xl|3xl))?$/.test(c)) add('backdrop-filter', 'blur(12px)');
    else if (/^bg-gradient-to-/.test(c) || /^bg-linear-to-/.test(c)) gradient = true;
    else if ((m = c.match(/^(from|via|to)-([a-z]+)-\d+/)) && TW_HUE[m[2]]) stops.push(TW_HUE[m[2]]);
    else if (c === 'bg-clip-text') add('background-clip', 'text');
    else if (c === 'grid') add('display', 'grid');
    else if (c === 'flex' || c === 'inline-flex') add('display', 'flex');
    else if (c === 'flex-col') add('flex-direction', 'column');
    else if (c === 'flex-row') add('flex-direction', 'row');
    else if (c === 'hidden') add('display', 'none');
    else if ((m = c.match(/^grid-cols-(\d+)$/))) add('grid-template-columns', `repeat(${m[1]}, minmax(0, 1fr))`);
    else if (c === 'uppercase') add('text-transform', 'uppercase');
    else if (/^tracking-(wide|wider|widest)$/.test(c)) add('letter-spacing', '0.1em');
    else if (c === 'font-sans') add('font-family', 'system-ui, sans-serif');
    else if (c === 'bg-white') add('background-color', '#ffffff');
    else if (c === 'bg-black') add('background-color', '#000000');
    else if (c === 'text-white') add('color', '#ffffff');
    else if (c === 'text-black') add('color', '#000000');
    else if (/^(bg|text)-[a-z]+-\d+/.test(c) || /^bg-\[/.test(c)) add(c.startsWith('bg') ? 'x-unknown-bg' : 'x-unknown-color', c);
  }
  if (gradient && stops.length) add('background', `linear-gradient(90deg, ${stops.join(', ')})`);
  return { decls: out, hover };
}

// ---------- the cascade ----------

const INHERITED = ['color', 'font-family', 'font-size', 'font-weight', 'text-align', 'text-transform', 'letter-spacing', 'x-unknown-color'];

export function toPx(value, parentPx = 16, rootPx = 16) {
  if (value === undefined || value === null) return null;
  const v = String(value).trim().toLowerCase();
  const m = v.match(/^(-?[\d.]+)(px|rem|em|%|pt)?$/);
  if (!m) {
    const clamp = v.match(/^clamp\(\s*[^,]+,\s*[^,]+,\s*([^)]+)\)$/);
    if (clamp) return toPx(clamp[1], parentPx, rootPx);
    return { 'xx-small': 9, 'x-small': 10, small: 13, medium: 16, large: 18, 'x-large': 24, 'xx-large': 32, smaller: parentPx * 0.83, larger: parentPx * 1.2 }[v] ?? null;
  }
  const n = parseFloat(m[1]);
  if (m[2] === 'rem') return n * rootPx;
  if (m[2] === 'em') return n * parentPx;
  if (m[2] === '%') return n / 100 * parentPx;
  if (m[2] === 'pt') return n * 4 / 3;
  if (!m[2] && n !== 0) return null;
  return n;
}

function expand(d) {
  const { prop, value } = d;
  const lower = value.toLowerCase();
  if (prop === 'background') {
    const image = /gradient\(|url\(/.test(lower);
    const flat = colorsIn(lower.replace(/[a-z-]*gradient\((?:[^()]|\([^()]*\))*\)/g, ' ').replace(/url\([^)]*\)/g, ' '));
    return [{ ...d, prop: 'background-image', value: image ? value : 'none' }, { ...d, prop: 'background-color', value: lower === 'none' || !flat.length ? 'transparent' : hex(flat[0]) + Math.round(flat[0].a * 255).toString(16).padStart(2, '0') }];
  }
  if (prop === 'font') {
    const m = value.match(/(?:^|\s)((?:[\d.]+(?:px|rem|em|%|pt))|(?:xx?-)?(?:small|large)|medium|clamp\([^)]*\))(?:\s*\/\s*[^\s]+)?\s+(.+)$/i);
    if (!m) return [];
    const out = [{ ...d, prop: 'font-size', value: m[1] }, { ...d, prop: 'font-family', value: m[2] }];
    const w = value.slice(0, value.indexOf(m[1])).match(/\b(bold|[1-9]00)\b/);
    if (w) out.push({ ...d, prop: 'font-weight', value: w[1] });
    return out;
  }
  if (prop === '-webkit-background-clip') return [{ ...d, prop: 'background-clip' }];
  if (prop === '-webkit-backdrop-filter') return [{ ...d, prop: 'backdrop-filter' }];
  return [d];
}

// Gives every element two maps: own (what rules set on it) and style (own plus what it inherits).
// Each entry is { value, line, file }. Returns the rules that apply on hover and similar states.
export function cascade(root, sheets, { baseFont } = {}) {
  const vars = {};
  const normal = [], stateRules = [];
  let order = 0;
  for (const sheet of sheets) {
    for (const rule of sheet.rules) {
      for (const d of rule.decls) if (d.prop.startsWith('--')) vars[d.prop] = d.value;
      for (const text of rule.selectors) {
        const sel = parseSelector(text);
        if (!sel) continue;
        (sel.state ? stateRules : normal).push({ ...sel, text, decls: rule.decls, file: rule.file, order: order++ });
      }
    }
  }
  const resolve = (value, depth = 0) => (depth > 6 || !value.includes('var(') ? value : resolve(value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, (m, name, fallback) => vars[name] ?? fallback ?? m), depth + 1));

  const visit = (el, inherited) => {
    const hits = [];
    const util = utilityDecls(el);
    for (const d of util.decls) hits.push({ d, rank: 50, order: -1, file: el.file });
    if (util.hover.length) stateRules.push({ text: 'hover:scale', decls: util.hover, file: undefined, el, order: order++, spec: 100, steps: null });
    for (const r of normal) if (matches(el, r.steps)) for (const d of r.decls) hits.push({ d, rank: r.spec + (d.important ? 1e7 : 0), order: r.order, file: r.file });
    if (el.attrs.style) for (const d of parseInline(el.attrs.style, el.line)) hits.push({ d, rank: 1e6 + (d.important ? 1e7 : 0), order: 1e9, file: undefined });
    hits.sort((a, b) => a.rank - b.rank || a.order - b.order);
    el.own = {};
    for (const h of hits) {
      if (h.d.prop.startsWith('--')) continue;
      const value = resolve(h.d.value);
      if (value.includes('var(')) continue;
      for (const x of expand({ ...h.d, value })) el.own[x.prop] = { value: x.value, line: x.line, file: h.file, utility: !!h.d.utility };
    }
    el.style = { ...inherited, ...el.own };
    for (const k of INHERITED) if (el.own[k] && /^(inherit|unset)$/.test(el.own[k].value) && inherited[k]) el.style[k] = inherited[k];
    else if (el.own[k] && /^(inherit|unset)$/.test(el.own[k].value)) delete el.style[k];
    const parentPx = inherited['x-px'] ?? 16;
    const rootPx = el.tag === 'html' ? 16 : inherited['x-root'] ?? 16;
    let px = el.own['font-size'] ? toPx(el.own['font-size'].value, parentPx, rootPx) : null;
    if (px === null && !el.own['font-size']) px = { h1: 2, h2: 1.5, h3: 1.17, small: 0.83 }[el.tag] ? parentPx * { h1: 2, h2: 1.5, h3: 1.17, small: 0.83 }[el.tag] : parentPx;
    if (px === null) px = parentPx;
    el.px = px;
    const next = {};
    for (const k of INHERITED) if (el.style[k]) next[k] = el.style[k];
    next['x-px'] = px;
    next['x-root'] = el.tag === 'html' ? px : rootPx;
    for (const c of kids(el)) visit(c, next);
  };
  const start = baseFont ? { 'font-family': { value: baseFont, line: 0, file: undefined, base: true } } : {};
  for (const c of kids(root)) visit(c, start);
  return { stateRules, vars };
}

export const val = (el, prop) => el.style?.[prop]?.value;
export const own = (el, prop) => el.own?.[prop]?.value;
export { walk };
