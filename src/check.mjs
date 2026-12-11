// The mechanical check of one page. It reads the markup and the styles, works out roughly what
// each element looks like, and names every habit from rules/design-rules.json that it can prove.
// Rules that take a person's eye come back as questions. When the check cannot tell, it says
// nothing: a missed habit costs less than a false alarm.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHtml, isEl, kids, all, textOf, ownText, classes, within } from './html.mjs';
import { parseCss, cascade, colorsIn, parseColor, hsl, hex, over, contrast, toPx, splitTop, val, own } from './css.mjs';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const loadRules = () => JSON.parse(fs.readFileSync(path.join(REPO, 'rules', 'design-rules.json'), 'utf8')).rules;

const INLINE = new Set(['a', 'abbr', 'b', 'br', 'cite', 'code', 'em', 'i', 'kbd', 'mark', 'q', 's', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'label']);
const HEAD = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
const SKIP = ['script', 'style', 'svg', 'head', 'template', 'noscript', 'select', 'option', 'pre', 'code', 'textarea'];
const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const PICTO = /\p{Extended_Pictographic}/u;
const ONLY_PICTO = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|[\u200d\ufe0f\u20e3\s])+$/u;

function hidden(el) {
  for (let p = el; p && p.tag !== '#root'; p = p.parent) {
    if ('hidden' in p.attrs || own(p, 'display') === 'none' || own(p, 'visibility') === 'hidden' || p.attrs['aria-hidden'] === 'true') return true;
  }
  return false;
}

const firstFamily = (value) => splitTop(value || '', ',')[0].trim().replace(/^["']|["']$/g, '').toLowerCase();

function softShadow(value, minBlur) {
  if (!value || value === 'none') return false;
  return splitTop(value, ',').some((part) => {
    if (/\binset\b/.test(part)) return false;
    const lengths = part.replace(/(?:rgba?|hsla?)\([^)]*\)/g, ' ').match(/-?[\d.]+(?:px|rem|em)?(?=\s|$)/g) || [];
    const blur = lengths[2] ? toPx(lengths[2]) : 0;
    return blur !== null && blur >= minBlur;
  });
}

function radiusPx(value) {
  if (!value) return 0;
  let max = 0;
  for (const part of value.split(/[\s/]+/)) {
    if (part.endsWith('%')) { if (parseFloat(part) >= 40) max = Math.max(max, 9999); continue; }
    const px = toPx(part);
    if (px) max = Math.max(max, px);
  }
  return max;
}

// The opaque colors that can sit behind an element, or null when a picture or an unknown class
// makes it impossible to say.
function backdrop(el) {
  for (let p = el; p && p.tag !== '#root'; p = p.parent) {
    if (p.own['x-unknown-bg']) return null;
    const under = () => (p.parent && p.parent.tag !== '#root' ? backdrop(p.parent) : [WHITE]);
    const image = own(p, 'background-image');
    if (image && image !== 'none') {
      if (/url\(/.test(image)) return null;
      const stops = colorsIn(image);
      const below = under();
      if (!stops.length || !below) return null;
      return stops.flatMap((s) => below.map((u) => over(s, u)));
    }
    const raw = own(p, 'background-color');
    if (raw) {
      const c = parseColor(raw);
      if (!c) return null;
      if (c.a >= 0.999) return [c];
      if (c.a > 0) { const below = under(); return below ? below.map((u) => over(c, u)) : null; }
    }
    if (/absolute|fixed/.test(own(p, 'position') || '')) return null;
    if (p.tag === 'img' || p.tag === 'video' || p.tag === 'canvas') return null;
  }
  return [WHITE];
}

function gridColumns(value) {
  if (!value) return 0;
  const rep = value.match(/repeat\(\s*(\d+|auto-fit|auto-fill)/);
  if (rep) return /^\d+$/.test(rep[1]) ? Number(rep[1]) : -1;
  return splitTop(value.trim(), ' ').filter(Boolean).length;
}

export function checkPage({ html, file = 'page.html', sheets = [], unread = [] }) {
  const rules = Object.fromEntries(loadRules().map((r) => [r.id, r]));
  const root = parseHtml(html);
  const findings = [];
  const notes = unread.map((u) => `Could not read the stylesheet ${u}, so findings that depend on it are left out.`);

  const parsed = sheets.map((s) => parseCss(s.text, s.file));
  for (const el of all(root, (e) => e.tag === 'style')) parsed.push(parseCss(el.raw || '', undefined, el.rawLine - 1));
  const scripts = all(root, (e) => e.tag === 'script');
  const utilityFramework = scripts.some((s) => /tailwind/i.test(s.attrs.src || '')) || all(root, (e) => e.tag === 'link' && /tailwind/i.test(e.attrs.href || '')).length > 0;
  const { stateRules, vars } = cascade(root, parsed, { baseFont: utilityFramework ? 'system-ui' : undefined });
  const resolve = (value, depth = 0) => (depth > 6 || !value.includes('var(') ? value : resolve(value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (m, name, fb) => vars[name] ?? fb ?? m), depth + 1));

  const body = all(root, (e) => e.tag === 'body')[0] || root;
  const elements = all(body, (e) => !SKIP.includes(e.tag)).filter((e) => !within(e, SKIP) && !hidden(e));
  if (textOf(body).length < 120 && scripts.length) notes.push('This page has almost no words in its file: scripts build it in the browser. Save the page as the browser shows it (or print it from a headless browser with --dump-dom) and check that file.');

  // A text block is the nearest element that is not inline around some words.
  const blockSet = new Set();
  for (const el of elements) {
    if (ownText(el).replace(/\s/g, '').length < 3) continue;
    let b = el;
    while (INLINE.has(b.tag) && b.parent && b.parent.tag !== '#root' && b.parent.tag !== 'body') b = b.parent;
    if (b.tag !== 'button' && b.tag !== 'body' && !INLINE.has(b.tag)) blockSet.add(b);
  }
  const blocks = [...blockSet];

  const add = (id, at, detail, extra = {}) => {
    const r = rules[id];
    findings.push({ rule: id, name: r.name, line: at?.line || undefined, file: at?.file, detail, fix: r.fix, ...extra });
  };
  const lines = (els) => [...new Set(els.map((e) => e.line))].slice(0, 6);

  // --- The default font
  {
    const r = rules['default-font'];
    const counts = new Map();
    for (const b of blocks) { const k = firstFamily(val(b, 'font-family')); counts.set(k, (counts.get(k) || []).concat(b)); }
    const top = [...counts.entries()].sort((a, c) => c[1].length - a[1].length)[0];
    if (top && blocks.length >= 3 && top[1].length / blocks.length >= r.share) {
      const [family, els] = top;
      const src = els[0].style['font-family'];
      if (!family) { if (!unread.length) add('default-font', { line: els[0].line }, 'No font is chosen anywhere, so the browser shows its own default.'); }
      else if (src?.base) add('default-font', { line: els[0].line }, 'The page uses the styling framework\'s built-in system font and never chooses its own.');
      else if (r.fonts.includes(family)) add('default-font', src, `"${firstFamily(src.value) === family ? splitTop(src.value, ',')[0].trim().replace(/^["']|["']$/g, '') : family}" sets most of the text. It is the font a machine reaches for first.`);
    }
  }

  // --- The purple-to-blue gradient
  {
    const r = rules['stock-gradient'];
    const inHue = (c, from, to) => { const x = hsl(c); return c.a > 0.3 && x.s >= 0.35 && x.l >= 0.2 && x.l <= 0.85 && x.h >= from && x.h <= to; };
    const stock = (value) => {
      const stops = colorsIn(value);
      const purple = stops.findIndex((c) => inHue(c, r.hueFrom, r.hueTo));
      return purple >= 0 && stops.some((c, i) => i !== purple && inHue(c, r.partnerFrom, r.partnerTo));
    };
    const seen = new Set();
    const hits = [], solids = [];
    const consider = (prop, raw, at) => {
      const value = resolve(raw).toLowerCase();
      if (/gradient\(/.test(value)) {
        for (const g of value.match(/[a-z-]*gradient\((?:[^()]|\([^()]*\))*\)/g) || []) if (stock(g) && !seen.has(at.file + ':' + at.line)) { seen.add(at.file + ':' + at.line); hits.push(at); }
      } else if (/^background(-color)?$/.test(prop)) {
        const c = parseColor(value.split(/\s+/)[0]);
        if (c && c.a > 0.5 && r.solids.includes(hex(c)) && !seen.has(at.file + ':' + at.line)) { seen.add(at.file + ':' + at.line); solids.push(at); }
      }
    };
    for (const sheet of parsed) for (const rule of sheet.rules) for (const d of rule.decls) if (/^background/.test(d.prop)) consider(d.prop, d.value, { line: d.line, file: rule.file });
    for (const el of all(root, () => true)) {
      const g = el.own?.['background-image'];
      if (g && (g.utility || el.attrs.style)) consider('background-image', g.value, { line: el.line });
      const c = el.own?.['background-color'];
      if (c && el.attrs.style) consider('background-color', c.value.slice(0, 7), { line: el.line });
    }
    if (hits.length) add('stock-gradient', hits[0], `A gradient through purple, blue or pink${hits.length > 1 ? `, used ${hits.length} times` : ''}. It is the most common color choice on machine-made pages.`, { lines: hits.map((h) => h.line).slice(0, 6) });
    else if (solids.length) add('stock-gradient', solids[0], 'A background in the stock indigo or violet that machine-made pages use as their main color.', { lines: solids.map((h) => h.line).slice(0, 6) });
  }

  // --- Gradient headline text
  {
    const els = elements.filter((e) => own(e, 'background-clip') === 'text' && /gradient\(/.test(own(e, 'background-image') || ''));
    if (els.length) add('gradient-text', els[0].own['background-clip'].utility ? { line: els[0].line } : els[0].own['background-clip'], `Text filled with a gradient (${els.length} ${els.length === 1 ? 'place' : 'places'}).`, { lines: lines(els) });
  }

  // --- Emoji as icons
  {
    const hits = [];
    for (const el of elements) {
      const clean = textOf(el).replace(/[\u00a9\u00ae\u2122]/g, '').trim();
      if (!clean || !PICTO.test(clean)) continue;
      if (ONLY_PICTO.test(clean) && clean.length <= 12 && !kids(el).length && !ownText(el.parent || el).replace(ONLY_PICTO, '').trim()) hits.push(el);
      else if ((HEAD.includes(el.tag) || el.tag === 'button' || el.tag === 'li' || (el.tag === 'a' && /btn|button|cta/i.test(el.attrs.class || ''))) && /^(?:\p{Extended_Pictographic}[\ufe0f\u200d]*)+\s*\S/u.test(clean)) hits.push(el);
      else if ((HEAD.includes(el.tag) || el.tag === 'button') && /\S\s*(?:\p{Extended_Pictographic}[\ufe0f\u200d]*)+$/u.test(clean)) hits.push(el);
    }
    const unique = hits.filter((e) => !hits.includes(e.parent));
    if (unique.length) add('emoji-icons', { line: unique[0].line }, `${unique.length} emoji ${unique.length === 1 ? 'stands' : 'stand'} in for an icon or a bullet.`, { lines: lines(unique) });
  }

  // --- Everything centered
  {
    const r = rules['all-centered'];
    const body = blocks.filter((b) => !within(b, ['nav', 'footer']));
    const centered = body.filter((b) => val(b, 'text-align') === 'center');
    if (body.length >= r.min && centered.length / body.length >= r.share) {
      const src = centered[0].style['text-align'];
      add('all-centered', src.utility ? { line: centered[0].line } : src, `${centered.length} of ${body.length} blocks of text are centered.`);
    }
  }

  // --- Three identical cards
  {
    const rows = [];
    for (const parent of elements) {
      if (within(parent, ['nav', 'footer', 'header', 'table', 'form'])) continue;
      const cs = kids(parent).filter((c) => !SKIP.includes(c.tag));
      if (cs.length !== 3 && cs.length !== 6) continue;
      const display = own(parent, 'display') || '';
      const cols = gridColumns(own(parent, 'grid-template-columns'));
      const flexRow = /flex/.test(display) && !/column/.test(own(parent, 'flex-direction') || '') && cs.length === 3;
      const grid = /grid/.test(display) && (cols === 3 || (cols === -1 && cs.length === 3));
      if (!flexRow && !grid) continue;
      const sig = (c) => c.tag + '.' + classes(c).sort().join('.') + '|' + kids(c).map((k) => k.tag).join(',');
      if (!classes(cs[0]).length && cs[0].tag === 'div' && !kids(cs[0]).length) continue;
      if (new Set(cs.map(sig)).size !== 1) continue;
      const full = cs.every((c) => kids(c).length >= 2 && textOf(c).length >= 40);
      if (full) rows.push(parent);
    }
    if (rows.length) add('three-cards', { line: rows[0].line }, `${rows.length === 1 ? 'A row' : rows.length + ' rows'} of cards with the same shape: same size, same parts, same weight.`, { lines: lines(rows) });
  }

  // --- Rounded corners and soft shadows on everything
  {
    const r = rules['soft-round'];
    const boxes = elements.filter((e) => {
      const bg = parseColor(own(e, 'background-color'));
      return (bg && bg.a > 0) || (own(e, 'background-image') && own(e, 'background-image') !== 'none') || (own(e, 'border') && !/^(0|none)/.test(own(e, 'border'))) || (own(e, 'box-shadow') && own(e, 'box-shadow') !== 'none') || radiusPx(own(e, 'border-radius')) > 0;
    });
    const soft = boxes.filter((e) => radiusPx(own(e, 'border-radius')) >= r.radius && softShadow(own(e, 'box-shadow'), r.blur));
    const kinds = new Set(soft.map((e) => e.tag + '.' + classes(e).join('.')));
    if (soft.length >= r.min && kinds.size >= 2 && soft.length / boxes.length >= r.share) {
      const src = soft[0].own['box-shadow'];
      add('soft-round', src.utility ? { line: soft[0].line } : src, `${soft.length} of ${boxes.length} boxes on the page have both large rounded corners and a soft shadow.`);
    }
  }

  // --- Glass blur panels
  {
    const els = elements.filter((e) => /blur\(/.test(own(e, 'backdrop-filter') || '') && !['nav', 'header'].includes(e.tag) && !/fixed|sticky/.test(own(e, 'position') || ''));
    if (els.length) add('glass-panels', els[0].own['backdrop-filter'].utility ? { line: els[0].line } : els[0].own['backdrop-filter'], `${els.length} see-through ${els.length === 1 ? 'panel blurs' : 'panels blur'} what is behind ${els.length === 1 ? 'it' : 'them'}.`, { lines: lines(els) });
  }

  // --- Stock hero phrases
  {
    const r = rules['hero-phrases'];
    const hits = [];
    const headline = (e) => ['h1', 'h2', 'h3'].includes(e.tag) || e.tag === 'button' || (e.tag === 'a' && /btn|button|cta/i.test(e.attrs.class || '')) || (e.tag === 'p' && e.parent && kids(e.parent)[kids(e.parent).indexOf(e) - 1]?.tag === 'h1');
    for (const el of elements) {
      const isHead = headline(el);
      if (!isHead && !blockSet.has(el)) continue;
      const said = isHead ? textOf(el) : ownText(el);
      const t = said.toLowerCase().replace(/^[^a-z0-9]+/, '');
      for (const p of r.phrases) {
        if (p.where === 'headline' && !isHead) continue;
        const m = t.match(new RegExp(p.pattern, 'i'));
        if (m && !hits.some((h) => h.el === el)) hits.push({ el, said: said.replace(/^[^A-Za-z0-9]+/, '').slice(0, 70) });
      }
    }
    if (hits.length) add('hero-phrases', { line: hits[0].el.line }, `${hits.length === 1 ? 'A line' : hits.length + ' lines'} that could sit on any page for any business: ${hits.slice(0, 3).map((h) => `"${h.said}"`).join(', ')}.`, { lines: lines(hits.map((h) => h.el)) });
  }

  // --- The hover grow
  {
    const hits = [];
    for (const s of stateRules) {
      if (s.steps && !/:hover/.test(s.text)) continue;
      for (const d of s.decls) {
        if (d.prop !== 'transform' && d.prop !== 'scale') continue;
        const m = resolve(d.value).match(/(?:scale\(\s*|^)(1\.\d+)/);
        if (m && Number(m[1]) > 1 && Number(m[1]) <= 1.12) hits.push({ line: d.line, file: s.file });
      }
    }
    if (hits.length) add('hover-grow', hits[0], 'Elements swell a few percent when the pointer passes over them.', { lines: hits.map((h) => h.line).slice(0, 6) });
  }

  // --- Small body text
  {
    const r = rules['small-text'];
    const paras = blocks.filter((b) => textOf(b).length >= 60 && !HEAD.includes(b.tag) && !within(b, ['footer', 'nav']));
    const small = paras.filter((b) => b.px < r.floor);
    if (paras.length >= r.min && small.length / paras.length >= r.share) {
      const src = small[0].style['font-size'];
      add('small-text', src && !src.utility ? src : { line: small[0].line }, `Most paragraphs are set at ${Math.round(small[0].px * 10) / 10} pixels.`);
    }
  }

  // --- Faint text
  {
    const r = rules['faint-text'];
    const pairs = new Map();
    for (const el of elements) {
      if (ownText(el).replace(/\s/g, '').length < 2 || el.style['x-unknown-color']) continue;
      let clipped = false, opacity = 1;
      for (let p = el; p && p.tag !== '#root'; p = p.parent) {
        if (own(p, 'background-clip') === 'text') clipped = true;
        const o = own(p, 'opacity');
        // An opacity that an animation or a transition is about to change says nothing about the resting page.
        if (o !== undefined && !own(p, 'animation') && !own(p, 'animation-name') && !own(p, 'transition')) { const n = o.endsWith('%') ? parseFloat(o) / 100 : parseFloat(o); if (!Number.isNaN(n)) opacity *= n; else clipped = true; }
      }
      if (clipped || within(el, ['button']) && el.attrs.disabled !== undefined) continue;
      const raw = val(el, 'color');
      const fg = raw ? parseColor(raw) : { r: 0, g: 0, b: 0, a: 1 };
      if (!fg || fg.a === 0) continue;
      const behind = backdrop(el);
      if (!behind) continue;
      const alpha = fg.a * opacity;
      const best = behind.map((bg) => ({ bg, ratio: contrast(over({ ...fg, a: alpha }, bg), bg) })).sort((a, b) => b.ratio - a.ratio)[0];
      const weight = val(el, 'font-weight') || (HEAD.includes(el.tag) ? 'bold' : '');
      const large = el.px >= 24 || (el.px >= 18.5 && /bold|[6-9]00/.test(weight));
      const need = large ? r.large : r.body;
      if (best.ratio < need - 0.05) {
        const key = hex(over({ ...fg, a: alpha }, best.bg)) + ' on ' + hex(best.bg);
        if (!pairs.has(key)) pairs.set(key, { els: [], ratio: best.ratio, need });
        pairs.get(key).els.push(el);
      }
    }
    const list = [...pairs.entries()].sort((a, b) => b[1].els.length - a[1].els.length);
    if (list.length) {
      const total = list.reduce((n, [, p]) => n + p.els.length, 0);
      const [key, worst] = list[0];
      const src = worst.els[0].style.color;
      add('faint-text', src && !src.utility && src.line ? src : { line: worst.els[0].line }, `${total} ${total === 1 ? 'piece' : 'pieces'} of text sit too close to the color behind them. The most common: ${key}, which is ${worst.ratio.toFixed(1)} to 1 and needs ${worst.need} to 1.`, { lines: lines(list.flatMap(([, p]) => p.els)) });
    }
  }

  // --- A small label above every headline
  {
    const r = rules['label-stack'];
    const labels = elements.filter((el) => {
      if (HEAD.includes(el.tag) || kids(el).some((k) => !INLINE.has(k.tag))) return false;
      const t = textOf(el);
      if (t.length < 2 || t.length > 48) return false;
      const spaced = toPx(val(el, 'letter-spacing') || '0', el.px);
      if (val(el, 'text-transform') !== 'uppercase' || !(spaced > 0) || el.px > 14.5) return false;
      let node = el;
      while (node.parent && node.parent.tag !== 'body' && kids(node.parent).length === 1) node = node.parent;
      const sibs = node.parent ? kids(node.parent) : [];
      const next = sibs[sibs.indexOf(node) + 1];
      return next && ['h1', 'h2', 'h3'].includes(next.tag);
    });
    if (labels.length >= r.min) add('label-stack', { line: labels[0].line }, `${labels.length} headlines carry a small capital-letter label above them.`, { lines: lines(labels) });
  }

  // --- The long bullet list
  {
    const r = rules['long-bullets'];
    const lists = elements.filter((el) => {
      if (el.tag !== 'ul' || within(el, ['nav', 'footer', 'header', 'aside', 'details', 'menu'])) return false;
      const items = kids(el).filter((k) => k.tag === 'li');
      if (items.length < r.min) return false;
      if (items.every((li) => { const a = all(li, (e) => e.tag === 'a')[0]; return a && textOf(a) === textOf(li); })) return false;
      const words = items.reduce((n, li) => n + textOf(li).split(/\s+/).length, 0) / items.length;
      return words <= 14;
    });
    if (lists.length) add('long-bullets', { line: lists[0].line }, `A bullet list of ${kids(lists[0]).filter((k) => k.tag === 'li').length} short items${lists.length > 1 ? ` (and ${lists.length - 1} more like it)` : ''}.`, { lines: lines(lists) });
  }

  // --- Stand-in proof
  {
    const r = rules['stand-in-proof'];
    const hits = [];
    const names = new RegExp(r.names, 'i'), filler = new RegExp(r.filler, 'i');
    for (const el of elements) {
      const t = ownText(el);
      if (/(?:[\u2605\u2b50]\ufe0f?\s*){5}/.test(t)) hits.push({ el, what: 'a row of five stars' });
      else if (filler.test(t)) hits.push({ el, what: 'filler text' });
      else if (names.test(t)) hits.push({ el, what: 'a stand-in name' });
      if (el.tag === 'img' && r.imageHosts.some((h) => (el.attrs.src || '').includes(h))) hits.push({ el, what: 'a stand-in picture' });
    }
    if (hits.length) add('stand-in-proof', { line: hits[0].el.line }, `The page shows ${[...new Set(hits.map((h) => h.what))].join(', ')} where the true thing belongs.`, { lines: lines(hits.map((h) => h.el)) });
  }

  // --- Buttons that go nowhere
  {
    const r = rules['dead-links'];
    const dead = elements.filter((e) => e.tag === 'a' && e.attrs.href !== undefined && r.hrefs.includes(e.attrs.href.trim().toLowerCase()) && !e.attrs.onclick && !e.attrs.role && !Object.keys(e.attrs).some((k) => k.startsWith('data-') || k.startsWith('aria-')));
    if (dead.length) add('dead-links', { line: dead[0].line }, `${dead.length} ${dead.length === 1 ? 'link has' : 'links have'} no destination (href="#").`, { lines: lines(dead) });
  }

  for (const f of findings) if (f.lines && f.lines.length <= 1) delete f.lines;
  return { file, findings, notes };
}

export const lookItems = () => loadRules().filter((r) => r.kind === 'look').map((r) => ({ rule: r.id, name: r.name, ask: r.ask }));
