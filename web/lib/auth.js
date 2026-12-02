const crypto = require('crypto');

const COOKIE = 'ep_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const sha = v => crypto.createHash('sha256').update(String(v)).digest();
const sign = v => crypto.createHmac('sha256', process.env.SESSION_SECRET).update(v).digest('base64url');

function configured() {
  return Boolean(process.env.APP_PASSWORD && process.env.SESSION_SECRET && process.env.N8N_API_URL && process.env.N8N_API_KEY);
}
function passwordMatches(input) {
  return crypto.timingSafeEqual(sha(input || ''), sha(process.env.APP_PASSWORD));
}
function sessionCookie() {
  const exp = String(Date.now() + MAX_AGE * 1000);
  return `${COOKIE}=${exp}.${sign(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE}`;
}
function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}
function isAuthed(req) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}
module.exports = { configured, passwordMatches, sessionCookie, clearCookie, isAuthed, readBody };
