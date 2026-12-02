const { clearCookie } = require('../lib/auth');

module.exports = async (req, res) => {
  res.setHeader('Set-Cookie', clearCookie());
  return res.status(200).json({ ok: true });
};
