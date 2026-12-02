import crypto from 'node:crypto';

const COOKIE = 'ep_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const sha = v => crypto.createHash('sha256').update(String(v)).digest();
// Cookie-signing key: SESSION_SECRET if set, otherwise derived from the password and n8n key
// (changing either one signs you out everywhere, which is what you want).
const secret = () => process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(`ep-session|${process.env.APP_PASSWORD}|${process.env.N8N_API_KEY}`).digest('hex');
const sign = v => crypto.createHmac('sha256', secret()).update(v).digest('base64url');

export function configured() {
  return Boolean(process.env.APP_PASSWORD && process.env.N8N_API_URL && process.env.N8N_API_KEY);
}
export function passwordMatches(input) {
  return crypto.timingSafeEqual(sha(input || ''), sha(process.env.APP_PASSWORD));
}
export function sessionCookie() {
  const exp = String(Date.now() + MAX_AGE * 1000);
  return `${COOKIE}=${exp}.${sign(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE}`;
}
export function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}
export function isAuthed(req) {
  if (!configured()) return false;
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
export function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}
