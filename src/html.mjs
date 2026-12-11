// A small HTML reader: tags, attributes, text and the line each one starts on. It builds a tree
// good enough to ask "what does this page look like in its markup". No browser is involved.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const CLOSES_P = new Set(['address', 'article', 'aside', 'blockquote', 'div', 'dl', 'fieldset', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul']);
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '\u2026', mdash: '\u2014', ndash: '\u2013', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c', copy: '\u00a9', rarr: '\u2192', larr: '\u2190', check: '\u2713', starf: '\u2605', bigstar: '\u2605', bull: '\u2022', middot: '\u00b7', times: '\u00d7' };

export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(code); } catch { return m; }
    }
    return NAMED[e] ?? NAMED[e.toLowerCase()] ?? m;
  });
}

export function lineCounter(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) starts.push(i + 1);
  return (index) => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= index) lo = mid; else hi = mid - 1; }
    return lo + 1;
  };
}

const TAG = /<([a-zA-Z][^\s/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/y;
const ATTR = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

export function parseHtml(src) {
  const lineAt = lineCounter(src);
  const root = { tag: '#root', attrs: {}, children: [], parent: null, line: 1 };
  let cur = root, i = 0;
  const n = src.length;
  const addText = (raw, at) => { if (raw) cur.children.push({ text: decode(raw), line: lineAt(at), parent: cur }); };

  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt < 0) { addText(src.slice(i), i); break; }
    if (lt > i) addText(src.slice(i, lt), i);
    i = lt;
    if (src.startsWith('<!--', i)) { const e = src.indexOf('-->', i + 4); i = e < 0 ? n : e + 3; continue; }
    if (src[i + 1] === '!' || src[i + 1] === '?') { const e = src.indexOf('>', i); i = e < 0 ? n : e + 1; continue; }
    if (src[i + 1] === '/') {
      const e = src.indexOf('>', i);
      const name = src.slice(i + 2, e < 0 ? n : e).trim().toLowerCase();
      for (let p = cur; p && p !== root; p = p.parent) if (p.tag === name) { cur = p.parent; break; }
      i = e < 0 ? n : e + 1;
      continue;
    }
    TAG.lastIndex = i;
    const m = TAG.exec(src);
    if (!m) { addText('<', i); i++; continue; }
    const tag = m[1].toLowerCase();
    const attrs = {};
    for (const a of m[2].matchAll(ATTR)) {
      const k = a[1].toLowerCase();
      if (k !== '/' && !(k in attrs)) attrs[k] = decode(a[2] ?? a[3] ?? a[4] ?? '');
    }
    if (tag === 'li' && cur.tag === 'li') cur = cur.parent;
    if (CLOSES_P.has(tag) && cur.tag === 'p') cur = cur.parent;
    const el = { tag, attrs, children: [], parent: cur, line: lineAt(i) };
    cur.children.push(el);
    i += m[0].length;
    if (RAW.has(tag)) {
      const close = src.toLowerCase().indexOf(`</${tag}`, i);
      const end = close < 0 ? n : close;
      el.raw = src.slice(i, end);
      el.rawLine = lineAt(i);
      if (tag === 'title' || tag === 'textarea') el.children.push({ text: decode(el.raw), line: el.rawLine, parent: el });
      const gt = src.indexOf('>', end);
      i = close < 0 || gt < 0 ? n : gt + 1;
    } else if (!VOID.has(tag) && !m[2].trimEnd().endsWith('/')) cur = el;
  }
  return root;
}

export const isEl = (node) => node && node.tag !== undefined;
export const kids = (el) => el.children.filter(isEl);

export function walk(el, fn) {
  for (const c of el.children) if (isEl(c)) { if (fn(c) !== false) walk(c, fn); }
}

export function all(root, test) {
  const out = [];
  walk(root, (el) => { if (test(el)) out.push(el); });
  return out;
}

// Every word inside an element, with runs of white space folded to one space.
export function textOf(el) {
  if (!isEl(el)) return el.text;
  if (el.tag === 'script' || el.tag === 'style') return '';
  return el.children.map(textOf).join(' ').replace(/\s+/g, ' ').trim();
}

// Only the words written directly in this element, without its children's words.
export const ownText = (el) => el.children.filter((c) => !isEl(c)).map((c) => c.text).join(' ').replace(/\s+/g, ' ').trim();

export const classes = (el) => (el.attrs.class || '').split(/\s+/).filter(Boolean);

export function within(el, tags) {
  for (let p = el; p; p = p.parent) if (tags.includes(p.tag)) return true;
  return false;
}
