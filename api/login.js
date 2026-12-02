import { configured, passwordMatches, sessionCookie, readBody } from '../lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  if (!configured()) return res.status(500).json({ ok: false, error: 'Server is missing environment variables (see .env.example)' });
  const { password } = readBody(req);
  if (!passwordMatches(password)) {
    await new Promise(r => setTimeout(r, 800)); // slow down guessing
    return res.status(401).json({ ok: false, error: 'Wrong password' });
  }
  res.setHeader('Set-Cookie', sessionCookie());
  return res.status(200).json({ ok: true });
}
