// Server lokal: menyajikan halaman + API tiruan di /api (data hilang saat server mati).
const http = require('http'), fs = require('fs'), path = require('path');
const { createContext, call } = require('./mock-gas');
const ctx = createContext(); ctx.setup();
const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const port = Number(process.env.PORT || 8080);
http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api') {
    let b = ''; req.on('data', c => b += c); req.on('end', () => {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify(call(ctx, JSON.parse(b))));
    }); return;
  }
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  if (p === '/assets/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end("window.APP_CONFIG={API_URL:'http://localhost:" + port + "/api'};"); }
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log('http://localhost:' + port));
