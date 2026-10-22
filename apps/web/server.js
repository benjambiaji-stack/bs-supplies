import http from 'http';
import fs from 'fs';
import path from 'path';

const PORT = 5173;

http.createServer((req, res) => {
  // If the request is for the root, serve index.html
  let filePath = req.url === '/' ? '/src/pages/index.html' : req.url;

  // Remove query strings if any
  filePath = filePath.split('?')[0];

  // Build the full path
  const fullPath = path.join(process.cwd(), filePath);
  const ext = path.extname(fullPath);

  // Determine Content-Type
  const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
  };
  const contentType = mimeTypes[ext] || 'text/plain';

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end(`File not found: ${filePath}`);
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
}).listen(PORT, () => {
  console.log(`✅ Web App running at http://localhost:${PORT}`);
});
