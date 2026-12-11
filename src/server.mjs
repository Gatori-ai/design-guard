// The local report page: a page before and after, side by side, with what the check found in each.
// Listens on 127.0.0.1 only.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { REPO, home, listPages, findPage, report, brandFilled } from './store.mjs';

export const PORT = 4763;
const NAME = 'design-guard';
const TYPES = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain; charset=utf-8' };

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname === '/api/ping') return send(res, 200, { name: NAME, repo: REPO, home: home() });
      if (url.pathname === '/api/pages') return send(res, 200, { pages: listPages().map((p) => ({ name: p.name, kind: p.kind, title: p.title })), brand: brandFilled() });
      if (url.pathname === '/api/report') {
        const page = findPage(url.searchParams.get('name') || 'demo');
        if (!page) return send(res, 404, { error: 'No such page.' });
        return send(res, 200, await report(page));
      }
      // /view/<name>/<before|after>/<path>: the kept copy itself, for the two frames.
      const view = url.pathname.match(/^\/view\/([a-z0-9-]+)\/(before|after)\/(.*)$/);
      if (view) {
        const page = findPage(view[1]);
        if (!page) return send(res, 404, { error: 'No such page.' });
        const base = path.join(page.dir, view[2]);
        let file = path.resolve(base, decodeURIComponent(view[3]) || 'index.html');
        if (file !== base && !file.startsWith(base + path.sep)) return send(res, 404, { error: 'Not found.' });
        if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
        if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, { error: 'Not found.' });
        return send(res, 200, fs.readFileSync(file), TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
      }
      const files = { '/': 'index.html', '/ink.css': 'ink.css' };
      if (files[url.pathname]) return send(res, 200, fs.readFileSync(path.join(REPO, 'web', files[url.pathname])), TYPES[path.extname(files[url.pathname])]);
      if (url.pathname === '/assets/gatori-enso.png') return send(res, 200, fs.readFileSync(path.join(REPO, 'assets', 'gatori-enso.png')), TYPES['.png']);
      return send(res, 404, { error: 'Not found.' });
    } catch (e) {
      return send(res, 500, { error: e.message });
    }
  });
}

export function listen(port = PORT) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

// 'same' (this folder's server), 'other' (anything else, including another copy), or false.
export async function running(port = PORT) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(1500) });
    const j = r.ok ? await r.json().catch(() => ({})) : {};
    return j.name === NAME && j.repo === REPO && j.home === home() ? 'same' : 'other';
  } catch {
    return false;
  }
}
