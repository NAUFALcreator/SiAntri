// Entry point serverless Vercel: semua /api/* diteruskan ke Express app.
const app = require('../server');

module.exports = (req, res) => {
  const rawUrl = req.url || '/';
  const qIdx = rawUrl.indexOf('?');
  if (qIdx !== -1) {
    const params = new URLSearchParams(rawUrl.slice(qIdx + 1));
    const vercelPath = params.get('__vercel_path');
    if (vercelPath !== null) {
      params.delete('__vercel_path');
      const rest = params.toString();
      const cleanPath = vercelPath.replace(/^\/+/, '');
      req.url = '/api/' + cleanPath + (rest ? '?' + rest : '');
    }
  }
  return app(req, res);
};
