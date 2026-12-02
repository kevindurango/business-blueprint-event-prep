// Proxies app actions to the n8n "Web app API" webhook. The n8n key stays server-side.
import { configured, isAuthed, readBody } from '../lib/auth.js';

const ACTIONS = new Set(['state', 'create', 'status', 'note', 'assign', 'due', 'add-task', 'remove-task',
  'reschedule', 'rename', 'archive', 'unarchive', 'import']);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  if (!configured()) return res.status(500).json({ ok: false, error: 'Server is missing environment variables (see .env.example)' });
  if (!isAuthed(req)) return res.status(401).json({ ok: false, error: 'Not signed in' });

  const body = readBody(req);
  if (!ACTIONS.has(body.action)) return res.status(400).json({ ok: false, error: 'Unknown action' });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(process.env.N8N_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.N8N_API_KEY },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await r.text();
    if (!r.ok) return res.status(502).json({ ok: false, error: `n8n responded ${r.status}. Is the workflow active?` });
    res.setHeader('Content-Type', 'application/json');
    return res.status(200).send(text);
  } catch (e) {
    return res.status(502).json({ ok: false, error: e.name === 'AbortError' ? 'n8n timed out' : 'Could not reach n8n' });
  } finally {
    clearTimeout(timer);
  }
}
