// A static server for the checks. It sends the headers vercel.json sets, so header problems show up here and not after a deploy.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.md': 'text/markdown', '.wasm': 'application/wasm', '.xml': 'application/xml', '.txt': 'text/plain' };
export async function serve({ extra = {}, port = 0 } = {}) {
  const rules = (JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).headers || []).map(r => [new RegExp(`^${r.source}$`), r.headers]);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname), name = url === '/' ? '/index.html' : url;
    for (const [re, hs] of rules) if (re.test(url)) hs.forEach(h => res.setHeader(h.key, h.value));
    if (extra[name] !== undefined) { res.setHeader('Content-Type', TYPES[path.extname(name)] || 'text/html'); return res.end(extra[name]); }
    const file = path.join(ROOT, path.normalize(name)); if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream'); if (req.method === 'HEAD') return res.end(); fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
