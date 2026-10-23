const { app, BrowserWindow } = require('electron');
const path = require('path');
const http = require('http');
const fs = require('fs');

// 1. Start a tiny local web server just for the desktop app
const PORT = 5000;
const webSrcPath = path.join(__dirname, '../../web/src');

const server = http.createServer((req, res) => {
  let reqUrl = req.url === '/' ? '/pages/index.html' : req.url;

  // If the request is for the API, let it go to the real API (port 4000)
  // Otherwise, serve the local files
  let filePath = path.join(webSrcPath, reqUrl);

  const extname = String(path.extname(filePath)).toLowerCase();
  const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
  };

  const contentType = mimeTypes[extname] || 'application/octet-stream';

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404);
      res.end('File not found: ' + filePath);
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, () => {
  console.log(`Local desktop server running on port ${PORT}`);
});

// 2. Create the Electron window and point it to our local server
function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: "BS Supplies - Desktop",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    }
  });

  win.setMenuBarVisibility(false);

  // Load from our local server instead of a file:// URL
  win.loadURL(`http://localhost:${PORT}/`);
}

app.whenReady().then(() => {
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
