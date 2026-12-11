#!/usr/bin/env node
// Design Guard: the command line. One case per command.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { REPO, home, checkTarget, addPage, listPages, findPage, report, brandFilled } from '../src/store.mjs';
import { PORT, listen, running } from '../src/server.mjs';

const HELP = `Design Guard

  node bin/guard.mjs check <page> [--json]         name every AI-looking habit in a page, with the line and the fix
  node bin/guard.mjs add <page> [--name my-page]   keep a copy in pages/: before/ stays as it is, after/ is the copy to fix
  node bin/guard.mjs serve [--open] [--port 4763]  the local page: before and after side by side, with the findings
  node bin/guard.mjs status                        the kept pages and what is left to fix in each, as JSON

<page> is an HTML file, a folder of them, or an address that starts with http.
A kept page can also be checked by name: check my-page (its after copy), check demo/before.
Kept pages live in pages/, which git ignores. Set GUARD_HOME to keep them somewhere else.`;

function flags(args) {
  const out = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const next = args[i + 1];
      if (next === undefined || next.startsWith('--') || a === '--json' || a === '--open') out[a.slice(2)] = true;
      else out[a.slice(2)] = args[++i];
    } else out._.push(a);
  }
  return out;
}

function openUrl(url) {
  const cmd = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  try { spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).unref(); } catch { /* the address is printed */ }
}

function printReport(r) {
  for (const page of r.pages) {
    console.log(`\n${page.file}`);
    for (const f of page.findings) {
      const where = [f.file, f.line ? `line ${f.line}` : ''].filter(Boolean).join(', ');
      const others = (f.lines || []).filter((l) => l !== f.line);
      const more = others.length ? ` (also line${others.length > 1 ? 's' : ''} ${others.join(', ')})` : '';
      console.log(`  fix   ${f.name}${where ? ` [${where}]` : ''}${more}\n        ${f.detail}\n        Do this: ${f.fix}`);
    }
    for (const n of page.notes) console.log(`  note  ${n}`);
    if (!page.findings.length) console.log('  Clean. The check found none of the habits it can see.');
  }
  console.log('\nLook yourself. The check cannot see these, so open the page and answer each:');
  for (const l of r.look) console.log(`  look  ${l.name}\n        ${l.ask}`);
  console.log(`\n${r.fixes ? `${r.fixes} to fix` : 'Nothing to fix'}${r.pages.length > 1 ? ` across ${r.pages.length} pages` : ''}. ${r.look.length} to look at yourself.`);
}

// A kept page's name stands for its after copy; name/before and name/after pick a side.
function resolveTarget(t) {
  if (!t) throw new Error('Name the page to check: an HTML file, a folder, or an address that starts with http.');
  const m = t.match(/^([a-z0-9-]+)(?:\/(before|after))?\/?$/);
  const kept = m && findPage(m[1]);
  if (kept) return path.join(kept.dir, m[2] || 'after');
  return t;
}

const [cmd, ...rest] = process.argv.slice(2);
const f = flags(rest);

try {
  switch (cmd) {
    case 'check': {
      const r = await checkTarget(resolveTarget(f._[0]));
      if (f.json) console.log(JSON.stringify(r, null, 2));
      else printReport(r);
      process.exitCode = r.fixes ? 1 : 0;
      break;
    }
    case 'add': {
      if (!f._[0]) throw new Error('Name the page to keep: an HTML file, a folder, or an address that starts with http.');
      const p = await addPage(f._[0], typeof f.name === 'string' ? f.name : '');
      const rel = (d) => path.relative(REPO, d) || d;
      console.log(`Kept as "${p.name}".\n  ${rel(p.before)}  the page as it arrived. Leave it alone.\n  ${rel(p.after)}  the copy to fix.`);
      for (const s of p.skipped) console.log(`  note  ${s} was not copied (it is missing, or it sits outside the page's folder).`);
      console.log(`Next: node bin/guard.mjs check ${p.name}/before`);
      break;
    }
    case 'serve': {
      let port = Number(f.port) || PORT;
      let state = await running(port);
      for (let i = 0; state === 'other' && i < 20; i++) state = await running(++port);
      const url = `http://localhost:${port}/`;
      if (state === 'same') { console.log(`Design Guard is already running at ${url}`); if (f.open) openUrl(url); break; }
      await listen(port);
      console.log(`Design Guard is running at ${url}\nKept pages: ${home()}\nThe page works while this process runs. Press Ctrl+C to stop it.`);
      if (f.open) openUrl(url);
      break;
    }
    case 'status': {
      const pages = [];
      for (const p of listPages()) {
        const r = await report(p);
        pages.push({ name: p.name, kind: p.kind, before: r.before ? r.before.fixes : null, after: r.after ? r.after.fixes : null });
      }
      console.log(JSON.stringify({ home: home(), brandFilled: brandFilled(), pages: pages.filter((p) => p.kind === 'page'), sample: pages.find((p) => p.kind === 'demo') }, null, 2));
      break;
    }
    case undefined: case 'help': case '--help': case '-h':
      console.log(HELP); break;
    default:
      console.log(`There is no "${cmd}" command.\n\n${HELP}`); process.exitCode = 1;
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
