const http = require('http');
const fs = require('fs');
const path = require('path');

const port = Number(process.env.FRONTEND_PORT) || 5175;
const root = path.resolve(__dirname, 'FrontEnd', 'chrome-extension');
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const fileName = urlPath === '/' ? 'sidepanel.html' : urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(root, fileName);

  if (fullPath !== root && !fullPath.startsWith(root + path.sep)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(fullPath);
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'text/plain; charset=utf-8' });
    fs.createReadStream(fullPath).pipe(res);
  });
}).listen(port, '127.0.0.1', () => {
  console.log(`Research Assistant FrontEnd running at http://localhost:${port}`);
});
