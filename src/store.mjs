// Where pages come from and where kept copies live.
//
// A target is an HTML file, a folder of them, or an http address. A kept page is a folder in
// pages/<name>/ with two copies: before/ (the page as it arrived, never edited) and after/ (the
// copy the fixes go into). demo/ holds the sample in the same shape.
import fs from 'node:fs';
import path from 'node:path';
import { parseHtml, all } from './html.mjs';
import { checkPage, lookItems, REPO } from './check.mjs';

export { REPO };
export const DEMO = path.join(REPO, 'demo');
export const NAME = /^[a-z0-9][a-z0-9-]{0,60}$/;

// GUARD_HOME moves the pages folder, so tests and trials never touch a person's pages.
export const home = () => path.resolve(process.env.GUARD_HOME || path.join(REPO, 'pages'));

const isUrl = (t) => /^https?:\/\//i.test(t);
const FONT_HOSTS = /fonts\.googleapis\.com|fonts\.bunny\.net|use\.typekit\.net|fontawesome|font-awesome/i;
const SKIP_DIRS = new Set(['node_modules', '.git']);

async function get(url, ms = 15000) {
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(ms), redirect: 'follow', headers: { 'user-agent': 'design-guard' } }); }
  catch { throw new Error(`Could not reach ${url}. Check the address and the connection, or save the page as a file and check that.`); }
  if (!r.ok) throw new Error(`${url} answered ${r.status}.`);
  return r.text();
}

function stylesheetLinks(html) {
  const root = parseHtml(html);
  return all(root, (e) => e.tag === 'link' && /\bstylesheet\b/i.test(e.attrs.rel || '') && e.attrs.href).map((e) => e.attrs.href);
}

async function loadUrl(url) {
  const html = await get(url);
  const sheets = [], unread = [];
  for (const href of stylesheetLinks(html).slice(0, 20)) {
    if (FONT_HOSTS.test(href)) continue;
    const abs = new URL(href, url).href;
    try { sheets.push({ text: await get(abs, 8000), file: abs }); } catch { unread.push(abs); }
  }
  return { file: url, html, sheets, unread };
}

async function loadFile(file, base = path.dirname(file)) {
  const html = fs.readFileSync(file, 'utf8');
  const sheets = [], unread = [];
  for (const href of stylesheetLinks(html).slice(0, 20)) {
    if (FONT_HOSTS.test(href)) continue;
    if (isUrl(href) || href.startsWith('//')) {
      const abs = href.startsWith('//') ? 'https:' + href : href;
      try { sheets.push({ text: await get(abs, 5000), file: abs }); } catch { unread.push(abs); }
      continue;
    }
    const clean = decodeURIComponent(href.split(/[?#]/)[0]);
    const local = clean.startsWith('/') ? path.join(base, clean) : path.resolve(path.dirname(file), clean);
    if (fs.existsSync(local) && fs.statSync(local).isFile()) sheets.push({ text: fs.readFileSync(local, 'utf8'), file: path.relative(path.dirname(file), local) });
    else unread.push(href);
  }
  return { file, html, sheets, unread };
}

export function htmlFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.') || SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) htmlFiles(full, out);
    else if (/\.html?$/i.test(entry.name) && out.length < 40) out.push(full);
  }
  return out;
}

// Check a target. Returns { target, pages: [{ file, findings, notes }], look, fixes }.
export async function checkTarget(target) {
  let loaded;
  if (isUrl(target)) loaded = [await loadUrl(target)];
  else {
    const full = path.resolve(target);
    if (!fs.existsSync(full)) throw new Error(`There is no file or folder at ${target}. Give a path to an HTML file, a folder, or an address that starts with http.`);
    if (fs.statSync(full).isDirectory()) {
      const files = htmlFiles(full);
      if (!files.length) throw new Error(`No HTML files in ${target}.`);
      loaded = [];
      for (const f of files) loaded.push({ ...(await loadFile(f, full)), file: path.relative(full, f) });
    } else loaded = [{ ...(await loadFile(full)), file: path.basename(full) }];
  }
  const pages = loaded.map(checkPage);
  return { target, pages, look: lookItems(), fixes: pages.reduce((n, p) => n + p.findings.length, 0) };
}

// ---------- kept pages ----------

export function slugify(text) {
  return String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^https?:\/\//, '').replace(/\.html?$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'page';
}

function copyDir(from, to) {
  fs.cpSync(from, to, { recursive: true, filter: (src) => !SKIP_DIRS.has(path.basename(src)) && !(path.basename(src).startsWith('.') && src !== from) });
}

// Files a page points at that sit beside it or below it on disk.
function localRefs(html) {
  const root = parseHtml(html);
  const refs = new Set();
  for (const el of all(root, () => true)) {
    for (const attr of ['src', 'href', 'poster']) {
      const v = el.attrs[attr];
      if (!v || el.tag === 'a' || /^(https?:|\/\/|data:|mailto:|tel:|#|javascript:)/i.test(v)) continue;
      refs.add(decodeURIComponent(v.split(/[?#]/)[0]));
    }
  }
  return [...refs].filter((r) => r && !r.startsWith('/') && !path.normalize(r).startsWith('..'));
}

// Keep a copy of a page: before/ stays as it arrived, after/ is the copy to fix.
export async function addPage(target, name) {
  const slug = slugify(name || (isUrl(target) ? new URL(target).hostname + new URL(target).pathname : path.basename(path.resolve(target))));
  if (!NAME.test(slug)) throw new Error('Give the page a short name in letters, numbers and dashes with --name.');
  const dir = path.join(home(), slug);
  if (fs.existsSync(dir)) throw new Error(`pages/${slug} already exists. Pick another --name, or work in the copy that is there.`);
  const before = path.join(dir, 'before');
  const skipped = [];
  if (isUrl(target)) {
    const page = await loadUrl(target);
    fs.mkdirSync(before, { recursive: true });
    // One file that still looks right offline-ish: styles go inline, pictures load from the site.
    let html = page.html;
    const styles = page.sheets.map((s) => `<style>/* from ${s.file} */\n${s.text.replace(/<\/style/gi, '<\\/style')}\n</style>`).join('\n');
    html = html.replace(/<link\b[^>]*rel=["']?stylesheet["']?[^>]*>/gi, (tag) => (FONT_HOSTS.test(tag) ? tag : ''));
    const head = `<base href="${target.replace(/"/g, '&quot;')}">\n${styles}\n`;
    html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + '\n' + head) : head + html;
    fs.writeFileSync(path.join(before, 'index.html'), html);
    skipped.push(...page.unread);
  } else {
    const full = path.resolve(target);
    if (!fs.existsSync(full)) throw new Error(`There is no file or folder at ${target}.`);
    if (fs.statSync(full).isDirectory()) {
      if (!htmlFiles(full).length) throw new Error(`No HTML files in ${target}.`);
      fs.mkdirSync(dir, { recursive: true });
      copyDir(full, before);
    } else {
      fs.mkdirSync(before, { recursive: true });
      const html = fs.readFileSync(full, 'utf8');
      fs.writeFileSync(path.join(before, 'index.html'), html);
      const from = path.dirname(full);
      const copy = (rel) => {
        const src = path.join(from, rel);
        if (!fs.existsSync(src) || !fs.statSync(src).isFile()) return false;
        fs.mkdirSync(path.dirname(path.join(before, rel)), { recursive: true });
        fs.copyFileSync(src, path.join(before, rel));
        return true;
      };
      for (const rel of localRefs(html)) {
        if (!copy(rel)) { skipped.push(rel); continue; }
        if (/\.css$/i.test(rel)) {
          for (const m of fs.readFileSync(path.join(from, rel), 'utf8').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
            const sub = path.normalize(path.join(path.dirname(rel), m[1].split(/[?#]/)[0]));
            if (!/^(https?:|\/\/|data:)/i.test(m[1]) && !sub.startsWith('..') && !path.isAbsolute(sub)) copy(sub);
          }
        }
      }
    }
  }
  copyDir(before, path.join(dir, 'after'));
  fs.writeFileSync(path.join(dir, 'source.txt'), `${isUrl(target) ? target : path.resolve(target)}\n`);
  return { name: slug, dir, before, after: path.join(dir, 'after'), skipped };
}

export function entry(dir) {
  if (!fs.existsSync(dir)) return null;
  if (fs.existsSync(path.join(dir, 'index.html'))) return 'index.html';
  const files = htmlFiles(dir);
  return files.length ? path.relative(dir, files[0]).split(path.sep).join('/') : null;
}

// The demo first, then every kept page, newest first.
export function listPages() {
  const out = [{ name: 'demo', kind: 'demo', dir: DEMO, title: 'The sample: Maya Okafor, a made-up breathwork coach' }];
  const root = home();
  if (fs.existsSync(root)) {
    const dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && NAME.test(d.name) && (fs.existsSync(path.join(root, d.name, 'before')) || fs.existsSync(path.join(root, d.name, 'after'))));
    dirs.sort((a, b) => fs.statSync(path.join(root, b.name)).mtimeMs - fs.statSync(path.join(root, a.name)).mtimeMs);
    for (const d of dirs) out.push({ name: d.name, kind: 'page', dir: path.join(root, d.name), title: d.name });
  }
  return out;
}

export function findPage(name) {
  return listPages().find((p) => p.name === name) || null;
}

export async function report(page) {
  const side = async (which) => {
    const dir = path.join(page.dir, which);
    if (!entry(dir)) return null;
    const r = await checkTarget(dir);
    return { entry: entry(dir), pages: r.pages, fixes: r.fixes };
  };
  return { name: page.name, kind: page.kind, title: page.title, before: await side('before'), after: await side('after'), look: lookItems() };
}

// brand.md counts as filled in once any answer line has words after its label.
export function brandFilled() {
  const file = path.join(REPO, 'brand.md');
  if (!fs.existsSync(file)) return false;
  return fs.readFileSync(file, 'utf8').split('\n').some((l) => /^- \*\*[^*]+:\*\*\s*\S/.test(l));
}
