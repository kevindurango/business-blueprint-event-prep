// Run locally: npm i luxon && node dev-harness.js  → http://localhost:5678 (password: test-pass). Mimics Vercel + n8n with sample 2027 events.
// Local stand-in for Vercel (static + api/*.js) and n8n (runs the real Code-node JS).
const http = require('http'), fs = require('fs'), path = require('path'), { DateTime } = require('luxon');
const WEB = __dirname + '/web', N8N = __dirname + '/n8n/src';
const TODAY = process.env.TODAY || '2026-12-02';
Object.assign(process.env, { APP_PASSWORD: 'test-pass', SESSION_SECRET: 'local-secret', N8N_API_URL: 'http://localhost:5679/webhook/event-prep-api', N8N_API_KEY: 'k123' });
const S = {};
function runNode(file, input) {
  const f = new Function('DateTime', '$today', '$now', '$getWorkflowStaticData', '$input', fs.readFileSync(N8N + '/common.js', 'utf8') + '\n' + fs.readFileSync(N8N + '/' + file, 'utf8'));
  const now = DateTime.fromISO(TODAY, { zone: 'Australia/Sydney' }).set({ hour: 9 });
  return f(DateTime, now.startOf('day'), now, () => S, { first: () => ({ json: input }) });
}
// seed from the 2027 members calendar
const ev = (id, summary, d, t) => ({ id, status: 'confirmed', summary, start: t ? { dateTime: `${d}T${t}:00+11:00` } : { date: d } });
const items = [
  ev('ww0106', 'Workshop Wednesday', '2027-01-06', '10:00'), ev('dd0113', 'Deep Dive', '2027-01-13', '10:00'),
  ev('wp0118', 'Work Week @ WrkPod', '2027-01-18'), ev('ww0120', 'Workshop Wednesday', '2027-01-20', '10:00'),
  ev('dl0120', 'Dale Direct', '2027-01-20', '13:00'), ev('ww0127', 'Workshop Wednesday', '2027-01-27', '10:00'),
  ev('ad0128', 'A-Team Planning', '2027-01-28', '09:00'), ev('cf0201', 'Business Blueprint Conference (In-Person)', '2027-02-01'),
  ev('ww0210', 'Workshop Wednesday', '2027-02-10', '10:00'), ev('rt0212', 'Online Round Table', '2027-02-12', '10:00'),
  ev('dd0217', 'Deep Dive', '2027-02-17', '10:00'), ev('ww0224', 'Workshop Wednesday', '2027-02-24', '10:00'),
  ev('ww0303', 'Workshop Wednesday', '2027-03-03', '10:00'), ev('bl0411', 'BALESIN Fast Track', '2027-04-11'),
  ev('ph0326', 'Easter Weekend (public holiday)', '2027-03-26'),
];
if (!process.env.NOSEED) {
  runNode('sync-calendar.js', { items });
  // some progress
  const conf = Object.values(S.events).find(e => e.name.includes('Conference'));
  [0, 1, 2].forEach(i => conf.tasks[i].status = 'done'); conf.tasks[3].status = 'progress';
  conf.tasks[4].status = 'blocked'; conf.tasks[4].note = 'Waiting on venue confirmation';
  const bal = Object.values(S.events).find(e => e.name.includes('BALESIN')); bal.tasks[0].status = 'done';
}
// fake n8n
http.createServer((req, res) => {
  let b = ''; req.on('data', c => b += c); req.on('end', () => {
    if (req.headers['x-api-key'] !== 'k123') { res.writeHead(403); return res.end('Authorization data is wrong!'); }
    const out = runNode('api.js', { body: JSON.parse(b || '{}') })[0].json;
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out));
  });
}).listen(5679);
// fake vercel
http.createServer((req, res) => {
  let b = ''; req.on('data', c => b += c); req.on('end', async () => {
    const url = req.url.split('?')[0];
    if (url.startsWith('/api/')) {
      const h = require(path.join(WEB, url + '.js'));
      try { req.body = JSON.parse(b || '{}'); } catch { req.body = b; }
      res.status = c => { res.statusCode = c; return res; };
      res.json = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); return res; };
      res.send = s => { res.end(s); return res; };
      return h(req, res);
    }
    const f = path.join(WEB, 'public', url === '/' ? 'index.html' : url);
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': 'text/html' }); res.end(fs.readFileSync(f));
  });
}).listen(5678, () => console.log('ready'));
// expose digest for inspection
if (process.env.DIGEST) { const d = runNode('build-reminders.js', {}); console.log(d[0] ? d[0].json.text : '(no digest)'); }
