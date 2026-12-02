// Local stand-in for Vercel (static files + api/*.js) and n8n (runs the real Code-node JS).
// Run: npm i luxon && node dev-harness.mjs  -> http://localhost:5678 (password: test-pass)
// FAKE_CLAUDE=1 makes /api/extract-pdf return data/2027-members-calendar.json instead of calling Claude.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, 'web', 'package.json'));
const { DateTime } = require(process.env.LUXON || 'luxon');
const WEB = path.join(here, 'web'), N8N = path.join(here, 'n8n', 'src');
const TODAY = process.env.TODAY || DateTime.now().setZone('Australia/Sydney').toISODate();
Object.assign(process.env, { APP_PASSWORD: 'test-pass', SESSION_SECRET: 'local-secret', N8N_API_URL: 'http://localhost:5679/webhook/event-prep-api', N8N_API_KEY: 'k123' });
const S = {};
export function runNode(file, input) {
  const f = new Function('DateTime', '$today', '$now', '$getWorkflowStaticData', '$input', fs.readFileSync(path.join(N8N, 'common.js'), 'utf8') + '\n' + fs.readFileSync(path.join(N8N, file), 'utf8'));
  const now = DateTime.fromISO(TODAY, { zone: 'Australia/Sydney' }).set({ hour: 9 });
  return f(DateTime, now.startOf('day'), now, () => S, { first: () => ({ json: input }) });
}
http.createServer((req, res) => { // fake n8n
  let b = ''; req.on('data', c => b += c); req.on('end', () => {
    if (req.headers['x-api-key'] !== 'k123') { res.writeHead(403); return res.end('Authorization data is wrong!'); }
    const out = runNode('api.js', { body: JSON.parse(b || '{}') })[0].json;
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out));
  });
}).listen(5679);
http.createServer((req, res) => { // fake Vercel
  let b = ''; req.on('data', c => b += c); req.on('end', async () => {
    const url = req.url.split('?')[0];
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); return res; };
    res.send = s => { res.end(s); return res; };
    if (url.startsWith('/api/')) {
      try { req.body = JSON.parse(b || '{}'); } catch { req.body = b; }
      if (url === '/api/extract-pdf' && process.env.FAKE_CLAUDE) {
        await new Promise(r => setTimeout(r, 1500));
        const d = JSON.parse(fs.readFileSync(path.join(here, 'data', '2027-members-calendar.json'), 'utf8'));
        return res.json({ ok: true, calendar_name: 'Business Blueprint Members 2027', updated: '5 Nov 2026', warnings: ['Demo: stubbed Claude response'], ...d });
      }
      const mod = await import(pathToFileURL(path.join(WEB, url + '.js')).href);
      return mod.default(req, res);
    }
    const f = path.join(WEB, 'public', url === '/' ? 'index.html' : url);
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': 'text/html' }); res.end(fs.readFileSync(f));
  });
}).listen(5678, () => console.log(`ready on http://localhost:5678 (today=${TODAY})`));
