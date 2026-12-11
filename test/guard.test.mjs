import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'design-guard-'));
process.env.GUARD_HOME = path.join(scratch, 'pages');

const { parseHtml, all, textOf, decode } = await import('../src/html.mjs');
const { parseCss, parseColor, contrast, parseSelector, cascade, val, toPx } = await import('../src/css.mjs');
const { checkPage, loadRules, lookItems, REPO } = await import('../src/check.mjs');
const { checkTarget, addPage, listPages, slugify, brandFilled, home } = await import('../src/store.mjs');
const { listen } = await import('../src/server.mjs');

const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const page = (style, body) => `<!DOCTYPE html><html><head><style>${style}</style></head><body>${body}</body></html>`;
const found = (html, sheets) => checkPage({ html, sheets }).findings.map((f) => f.rule);
const CHECKS = loadRules().filter((r) => r.kind === 'check').map((r) => r.id);

// A plain, hand-made page: one chosen font, left-aligned, solid colors, true links.
const PLAIN = page(
  `body { font-family: 'Fraunces', Georgia, serif; font-size: 18px; color: #222; background: #faf7f0; }
   h1 { font-size: 48px; } .note { color: #555; } a.button { background: #123; color: #fff; padding: 12px 20px; border-radius: 2px; }`,
  `<main><h1>Six weeks of breath practice for people who cannot switch off</h1>
   <p>Ten minutes a day and one live call a week. The next group starts in March and holds 24 people.</p>
   <p class="note">Each week adds one practice, and you keep the ones that work for you after the course ends.</p>
   <p>Recordings stay up, so a missed call costs you nothing, and the group stays small on purpose.</p>
   <p><a class="button" href="/join">Save a place</a></p></main>`,
);

test('the HTML reader keeps tags, text, entities and lines', () => {
  const root = parseHtml('<!DOCTYPE html>\n<html>\n<body>\n<p class="a b">One &amp; two<br>three</p>\n<ul><li>x<li>y</ul>\n<script>if (a < b) {}</script>\n</body></html>');
  const p = all(root, (e) => e.tag === 'p')[0];
  assert.equal(p.line, 4);
  assert.equal(textOf(p), 'One & two three');
  assert.equal(all(root, (e) => e.tag === 'li').length, 2);
  assert.equal(all(root, (e) => e.tag === 'li')[1].parent.tag, 'ul');
  assert.equal(decode('&#128640;&hellip;&#x2713;'), '\u{1F680}\u2026\u2713');
});

test('the CSS reader keeps rules, lines, colors and the cascade', () => {
  const sheet = parseCss('/* note */\nbody { color: #333; }\n@media (max-width: 600px) { body { color: red; } }\n@media (min-width: 900px) { .a { font-size: 20px } }\n.a:hover { color: blue }');
  assert.equal(sheet.rules.length, 3);
  assert.equal(sheet.rules[0].decls[0].line, 2);
  assert.deepEqual(parseColor('#fff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.equal(Math.round(parseColor('hsl(0, 100%, 50%)').r), 255);
  assert.equal(parseColor('rgb(0 0 0 / 50%)').a, 0.5);
  assert.equal(parseColor('var(--x)'), null);
  assert.equal(Math.round(contrast(parseColor('#000'), parseColor('#fff'))), 21);
  assert.equal(parseSelector('a::before'), null);
  assert.equal(parseSelector('.card:hover > h3').state, true);
  assert.equal(toPx('1.5rem'), 24);
  const root = parseHtml('<html><body><div id="x" class="box"><p>Hi <span>there</span></p></div><p style="text-align:right">Bye</p></body></html>');
  cascade(root, [parseCss(':root { --c: center } body { text-align: left } #x { text-align: var(--c) } .box { text-align: right } div > p { font-size: 2em }')]);
  const [inner, outer] = all(root, (e) => e.tag === 'p');
  assert.equal(val(inner, 'text-align'), 'center');
  assert.equal(val(all(root, (e) => e.tag === 'span')[0], 'text-align'), 'center');
  assert.equal(inner.px, 32);
  assert.equal(val(outer, 'text-align'), 'right');
});

test('the sample before page trips every rule the check has', async () => {
  const r = await checkTarget(path.join(REPO, 'demo', 'before'));
  assert.deepEqual(r.pages[0].findings.map((f) => f.rule).sort(), [...CHECKS].sort());
  assert.equal(r.fixes, 16);
  for (const f of r.pages[0].findings) assert.ok(f.name && f.detail && f.fix && f.line > 0, f.rule);
  assert.equal(r.pages[0].findings.find((f) => f.rule === 'default-font').line, 12);
});

test('the sample after page comes back clean', async () => {
  const r = await checkTarget(path.join(REPO, 'demo', 'after'));
  assert.deepEqual(r.pages[0].findings, []);
  assert.deepEqual(r.pages[0].notes, []);
  assert.equal(r.look.length, 9);
});

test('a plain hand-made page and the report page raise nothing', () => {
  assert.deepEqual(found(PLAIN), []);
  assert.deepEqual(found(read('web/index.html'), [{ text: read('web/ink.css'), file: 'ink.css' }]), []);
});

test('fonts: a default is named, a chosen font is left alone', () => {
  const body = '<h1>A headline</h1><p>First paragraph of words.</p><p>Second paragraph of words.</p>';
  assert.ok(found(page("body { font-family: Inter, sans-serif }", body)).includes('default-font'));
  assert.ok(found(page("body { font: 16px/1.5 -apple-system, sans-serif }", body)).includes('default-font'));
  assert.ok(found(page('', body)).includes('default-font'));
  assert.ok(!found(page("body { font-family: 'DM Sans', Inter, sans-serif }", body)).includes('default-font'));
  assert.ok(!found(page("body { font-family: Inter } h1, p { font-family: Fraunces, serif }", body)).includes('default-font'));
  // Code samples in a system font are not the page's font.
  assert.ok(!found(page("body { font-family: Fraunces, serif } pre { font-family: monospace }", body + '<pre>code here</pre>')).includes('default-font'));
  assert.ok(!checkPage({ html: page('', body), unread: ['site.css'] }).findings.some((f) => f.rule === 'default-font'));
});

test('gradients: purple with blue or pink is named, other fades are left alone', () => {
  const hit = (css) => found(page(`body { font-family: Fraunces } ${css}`, '<p>Hello there, reader.</p>')).includes('stock-gradient');
  assert.ok(hit('.hero { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%) }'));
  assert.ok(hit('.hero { background-image: linear-gradient(to right, rgb(99, 102, 241), rgb(236, 72, 153)) }'));
  assert.ok(hit(':root { --a: #8b5cf6; --b: #3b82f6 } .hero { background: linear-gradient(var(--a), var(--b)) }'));
  assert.ok(hit('.btn { background: #6366f1 }'));
  assert.ok(!hit('.hero { background: linear-gradient(#F4EEE4, #EADFCB) }'));
  assert.ok(!hit('.hero { background: linear-gradient(90deg, #1F3B3A, #8FA58A) }'));
  assert.ok(!hit('.hero { background: linear-gradient(rgba(0,0,0,.4), rgba(0,0,0,.7)), url(photo.jpg) }'));
  assert.ok(!hit('.hero { background: #C2643D } a { color: #6366f1 }'));
  assert.ok(found(page('.t { background: linear-gradient(90deg, #f97316, #eab308); -webkit-background-clip: text; }', '<h1 class="t">Hello</h1>')).includes('gradient-text'));
});

test('emoji: an icon or a bullet is named, an emoji inside a sentence is left alone', () => {
  const hit = (body) => found(page('body { font-family: Fraunces }', body)).includes('emoji-icons');
  assert.ok(hit('<div class="icon">&#128640;</div><h3>Fast</h3>'));
  assert.ok(hit('<h2>&#10024; New things</h2>'));
  assert.ok(hit('<ul><li>&#9989; One thing</li></ul>'));
  assert.ok(hit('<button>Start now &#128640;</button>'));
  assert.ok(!hit('<p>We had a great week &#128522; and the group filled up.</p>'));
  assert.ok(!hit('<p>&copy; 2026 Maya Okafor &rarr; all rights reserved &#10003;</p>'));
});

test('centering: a centered page is named, one centered line is left alone', () => {
  const six = '<h1>One</h1><p>Two words</p><h2>Three</h2><p>Four words</p><h2>Five</h2><p>Six words</p>';
  assert.ok(found(page('body { font-family: Fraunces; text-align: center }', six)).includes('all-centered'));
  assert.ok(!found(page('body { font-family: Fraunces } h1 { text-align: center }', six)).includes('all-centered'));
  assert.ok(!found(page('body { font-family: Fraunces; text-align: center }', '<h1>One</h1><p>Two words</p>')).includes('all-centered'));
  assert.ok(!found(page('body { font-family: Fraunces; text-align: center } main { text-align: left }', `<main>${six}</main>`)).includes('all-centered'));
});

test('cards: three identical boxes in a row are named, other rows are left alone', () => {
  const card = (h) => `<div class="card"><h3>${h}</h3><p>Some words about this thing, enough to fill it.</p></div>`;
  const hit = (css, body) => found(page(`body { font-family: Fraunces } ${css}`, body)).includes('three-cards');
  assert.ok(hit('.row { display: grid; grid-template-columns: repeat(3, 1fr) }', `<div class="row">${card('A')}${card('B')}${card('C')}</div>`));
  assert.ok(hit('.row { display: flex }', `<div class="row">${card('A')}${card('B')}${card('C')}</div>`));
  assert.ok(!hit('.row { display: flex; flex-direction: column }', `<div class="row">${card('A')}${card('B')}${card('C')}</div>`));
  assert.ok(!hit('.row { display: grid; grid-template-columns: 2fr 1fr }', `<div class="row">${card('A')}${card('B')}</div>`));
  assert.ok(!hit('.row { display: flex }', `<div class="row">${card('A')}<div class="card big"><h3>B</h3><p>Words.</p><img src="b.jpg" alt=""></div>${card('C')}</div>`));
  assert.ok(!hit('nav { display: flex }', '<nav><a href="/a">About</a><a href="/b">Work</a><a href="/c">Contact</a></nav>'));
});

test('surfaces: soft boxes everywhere, glass and the hover grow are named; one of each is not', () => {
  const soft = 'border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,.1)';
  const hit = (rule, css, body) => found(page(`body { font-family: Fraunces } ${css}`, body)).includes(rule);
  assert.ok(hit('soft-round', `.card, .btn { ${soft} }`, '<div class="card">A</div><div class="card">B</div><div class="card">C</div><a class="btn" href="/x">Go</a>'));
  assert.ok(!hit('soft-round', `.menu { ${soft} }`, '<div class="menu">Menu</div><p>Text</p>'));
  assert.ok(!hit('soft-round', '.card { border-radius: 16px; border: 1px solid #ccc }', '<div class="card">A</div><div class="card">B</div><div class="card">C</div><div class="card">D</div>'));
  assert.ok(hit('glass-panels', '.panel { background: rgba(255,255,255,.1); backdrop-filter: blur(12px) }', '<div class="panel">Hi</div>'));
  assert.ok(!hit('glass-panels', 'header { position: sticky; top: 0; backdrop-filter: blur(12px) }', '<header>Site</header>'));
  assert.ok(hit('hover-grow', '.card:hover { transform: scale(1.05) }', '<div class="card">A</div>'));
  assert.ok(!hit('hover-grow', '.card:hover { border-color: #000 } .zoom { transform: scale(1.5) }', '<div class="card">A</div>'));
});

test('words: stock phrases in a headline are named, the same word in a paragraph is not', () => {
  const hit = (body) => found(page('body { font-family: Fraunces }', body)).includes('hero-phrases');
  assert.ok(hit('<h1>Unlock Your Potential</h1>'));
  assert.ok(hit('<h1>Breathwork</h1><p>Transform your life with every breath.</p>'));
  assert.ok(hit('<h2>Where Science Meets Serenity</h2>'));
  assert.ok(hit('<p>Join 10,000+ happy members today.</p>'));
  assert.ok(!hit('<h1>Six weeks of breath practice</h1><p>Filler.</p><p>The door will unlock your room at four, and you can transform your notes into a plan later.</p>'));
  assert.ok(!hit('<h1>Join the March group</h1><p>24 places.</p>'));
});

test('text: small and faint text are named, readable text is left alone', () => {
  const long = 'These are enough words to count as a paragraph of body text on a page.';
  const three = `<p>${long}</p><p>${long}</p><p>${long}</p>`;
  const hit = (rule, css, body = three) => found(page(`body { font-family: Fraunces } ${css}`, body)).includes(rule);
  assert.ok(hit('small-text', 'body { font-size: 14px }'));
  assert.ok(hit('small-text', 'p { font-size: 0.8rem }'));
  assert.ok(!hit('small-text', 'body { font-size: 16px } .fine { font-size: 12px }', three + '<p class="fine">A short note.</p>'));
  assert.ok(hit('faint-text', 'p { color: #9ca3af }'));
  assert.ok(hit('faint-text', 'body { background: #111827 } p { color: #4b5563 }'));
  assert.ok(hit('faint-text', '.hero { background: linear-gradient(#667eea, #764ba2) } .hero p { color: rgba(255,255,255,.5) }', `<div class="hero">${three}</div>`));
  assert.ok(!hit('faint-text', 'p { color: #374151 }'));
  assert.ok(!hit('faint-text', 'body { background: #111827 } p { color: #e5e7eb }'));
  // Over a picture, or a color the check cannot read, it stays quiet.
  assert.ok(!hit('faint-text', '.hero { background: url(photo.jpg) } p { color: #fff }', `<div class="hero">${three}</div>`));
  assert.ok(!hit('faint-text', 'p { color: #9ca3af }', `<div class="bg-slate-900">${three}</div>`));
  assert.ok(!hit('faint-text', '.in { opacity: 0; animation: rise 1s forwards }', `<div class="in">${three}</div>`));
  // Large headlines need 3 to 1.
  assert.ok(!hit('faint-text', 'h1 { font-size: 60px; color: #C2643D } body { background: #F4EEE4 }', '<h1>Steady</h1>'));
});

test('labels, lists, proof and links', () => {
  const hit = (rule, css, body) => found(page(`body { font-family: Fraunces } ${css}`, body)).includes(rule);
  const eyebrow = '.eyebrow { text-transform: uppercase; letter-spacing: .15em; font-size: 12px }';
  assert.ok(hit('label-stack', eyebrow, '<div class="eyebrow">Features</div><h2>One</h2><div class="eyebrow">Pricing</div><h2>Two</h2>'));
  assert.ok(!hit('label-stack', eyebrow, '<div class="eyebrow">Features</div><h2>One</h2><h2>Two</h2>'));
  const items = (n) => `<ul>${'<li>A short point</li>'.repeat(n)}</ul>`;
  assert.ok(hit('long-bullets', '', items(7)));
  assert.ok(!hit('long-bullets', '', items(4)));
  assert.ok(!hit('long-bullets', '', `<nav>${items(8)}</nav>`));
  assert.ok(!hit('long-bullets', '', `<ol>${'<li>A step</li>'.repeat(8)}</ol>`));
  assert.ok(hit('stand-in-proof', '', '<div>&#9733;&#9733;&#9733;&#9733;&#9733;</div>'));
  assert.ok(hit('stand-in-proof', '', '<p>Lorem ipsum dolor sit amet.</p>'));
  assert.ok(hit('stand-in-proof', '', '<img src="https://via.placeholder.com/300" alt="">'));
  assert.ok(!hit('stand-in-proof', '', '<p>Rated &#9733; 4.8 by 212 students.</p><img src="maya.jpg" alt="Maya">'));
  assert.ok(hit('dead-links', '', '<a href="#">Get started</a>'));
  assert.ok(!hit('dead-links', '', '<a href="#join">Join</a><a href="/about">About</a><a href="#" role="button" aria-expanded="false">Menu</a>'));
});

test('utility class names in the markup are read too', () => {
  const html = `<!DOCTYPE html><html><head><script src="https://cdn.tailwindcss.com"></script></head><body class="text-center">
    <div class="bg-gradient-to-r from-indigo-500 to-purple-600"><h1 class="text-5xl">Hello there</h1><p>Some words here.</p></div>
    <div class="grid md:grid-cols-3">
      ${'<div class="rounded-2xl shadow-xl hover:scale-105"><h3>Title</h3><p>Words that describe this card for a while.</p></div>'.repeat(3)}
    </div>
    <div class="backdrop-blur-lg">Glass</div><a class="rounded-xl shadow-lg" href="/go">Go</a><p>More.</p><p>More again.</p></body></html>`;
  const rules = found(html);
  for (const id of ['default-font', 'stock-gradient', 'all-centered', 'three-cards', 'soft-round', 'glass-panels', 'hover-grow']) assert.ok(rules.includes(id), id);
});

test('a page that scripts build gets a note in place of findings', () => {
  const r = checkPage({ html: '<html><head><script src="app.js"></script></head><body><div id="root"></div></body></html>' });
  assert.ok(r.notes.some((n) => /scripts build it/.test(n)));
});

test('add keeps a before copy and an after copy, and leaves the original alone', async () => {
  const site = path.join(scratch, 'site');
  fs.mkdirSync(path.join(site, 'css'), { recursive: true });
  fs.writeFileSync(path.join(site, 'landing.html'), '<html><head><link rel="stylesheet" href="css/site.css"></head><body><h1>Unlock Your Calm</h1><p>One.</p><p>Two.</p><img src="me.png" alt=""></body></html>');
  fs.writeFileSync(path.join(site, 'css', 'site.css'), 'body { font-family: Roboto, sans-serif }');
  const before = fs.readFileSync(path.join(site, 'landing.html'), 'utf8');
  const kept = await addPage(path.join(site, 'landing.html'), 'My Landing');
  assert.equal(kept.name, 'my-landing');
  assert.deepEqual(kept.skipped, ['me.png']);
  assert.ok(fs.existsSync(path.join(home(), 'my-landing', 'before', 'css', 'site.css')));
  assert.ok(fs.existsSync(path.join(home(), 'my-landing', 'after', 'index.html')));
  assert.equal(fs.readFileSync(path.join(site, 'landing.html'), 'utf8'), before);
  await assert.rejects(() => addPage(path.join(site, 'landing.html'), 'my-landing'), /already exists/);
  const r = await checkTarget(path.join(home(), 'my-landing', 'after'));
  const rules = r.pages[0].findings.map((f) => f.rule);
  assert.ok(rules.includes('default-font') && rules.includes('hero-phrases'));
  assert.equal(r.pages[0].findings.find((f) => f.rule === 'default-font').file, path.join('css', 'site.css'));
  const folder = await addPage(site);
  assert.equal(folder.name, 'site');
  assert.deepEqual(listPages().map((p) => p.name).sort(), ['demo', 'my-landing', 'site']);
  assert.equal(slugify('https://Example.com/Offer Page.html'), 'example-com-offer-page');
  await assert.rejects(() => checkTarget(path.join(scratch, 'nothing.html')), /no file or folder/);
});

test('the server shows the sample and kept pages, and nothing else', async () => {
  const server = await listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const list = await (await fetch(`${base}/api/pages`)).json();
    assert.equal(list.pages[0].name, 'demo');
    assert.ok(list.pages.some((p) => p.name === 'my-landing'));
    const demo = await (await fetch(`${base}/api/report?name=demo`)).json();
    assert.equal(demo.before.fixes, 16);
    assert.equal(demo.after.fixes, 0);
    assert.equal(demo.look.length, 9);
    assert.equal((await fetch(`${base}/api/report?name=nope`)).status, 404);
    assert.match(await (await fetch(`${base}/view/demo/after/`)).text(), /Steady/);
    assert.equal((await fetch(`${base}/view/my-landing/before/css/site.css`)).headers.get('content-type'), 'text/css; charset=utf-8');
    assert.equal((await fetch(`${base}/view/demo/before/..%2F..%2Fpackage.json`)).status, 404);
    assert.equal((await fetch(`${base}/view/demo/before/%2e%2e/%2e%2e/package.json`)).status, 404);
    assert.equal((await fetch(`${base}/`)).status, 200);
    assert.equal((await fetch(`${base}/package.json`)).status, 404);
    assert.equal((await (await fetch(`${base}/api/ping`)).json()).name, 'design-guard');
    assert.equal(server.address().address, '127.0.0.1');
  } finally {
    server.close();
  }
});

test('the command line runs', () => {
  const run = (...a) => spawnSync(process.execPath, [path.join(REPO, 'bin', 'guard.mjs'), ...a], { encoding: 'utf8', cwd: REPO, env: { ...process.env } });
  assert.match(run('help').stdout, /Design Guard/);
  const before = run('check', 'demo/before');
  assert.equal(before.status, 1);
  assert.match(before.stdout, /fix {3}The default font \[line 12\]/);
  assert.match(before.stdout, /16 to fix\. 9 to look at yourself\./);
  const after = run('check', 'demo/after');
  assert.equal(after.status, 0);
  assert.match(after.stdout, /Clean\./);
  assert.match(after.stdout, /look {2}Never opened on a phone/);
  assert.equal(JSON.parse(run('check', 'demo/before', '--json').stdout).fixes, 16);
  assert.equal(run('check', 'my-landing').status, 1);
  const status = JSON.parse(run('status').stdout);
  assert.equal(status.brandFilled, false);
  assert.deepEqual(status.sample, { name: 'demo', kind: 'demo', before: 16, after: 0 });
  assert.ok(status.pages.some((p) => p.name === 'my-landing' && p.after > 0));
  assert.equal(run('check').status, 1);
  assert.equal(run('nonsense').status, 1);
});

test('brand.md ships empty and counts as filled once an answer is written', () => {
  assert.equal(brandFilled(), false);
  assert.match(read('brand.md'), /Colors I already use:\*\*/);
});

test('the rules keep the same names in every file, and PROMPT.md carries them word for word', () => {
  const md = read('rules/design-rules.md');
  const rules = loadRules();
  assert.equal(rules.length, 25);
  assert.equal(lookItems().length, 9);
  for (const r of rules) {
    assert.ok(md.includes(`### ${r.name}\n**Found by ${r.kind === 'check' ? 'the check' : 'eye'}.**`), `${r.name} is missing from design-rules.md or marked differently`);
    assert.ok(r.kind === 'check' ? r.fix : r.ask, r.id);
  }
  assert.equal((md.match(/^### /gm) || []).length, rules.length);
  const method = md.split('\n').slice(2).join('\n').trim();
  assert.ok(read('PROMPT.md').includes(method), 'PROMPT.md has drifted from rules/design-rules.md');
});

test('shipped files are ASCII with no long dashes', () => {
  for (const f of ['web/index.html', 'demo/before/index.html', 'demo/after/index.html', 'AGENTS.md', 'README.md', 'PROMPT.md', 'brand.md', 'rules/design-rules.md', 'rules/design-rules.json', 'src/check.mjs', 'src/css.mjs', 'src/html.mjs', 'src/store.mjs']) {
    assert.ok(!/[^\x00-\x7f]/.test(read(f)), `${f} has a non-ASCII character`);
  }
});
