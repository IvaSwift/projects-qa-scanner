#!/usr/bin/env node
// Dev server for Flutter web build.
// Intentional issues: wildcard CORS, no CSP, no X-Frame-Options.
const http = require('http');
const fs   = require('fs');
const path = require('path');

const PORT = parseInt(process.argv[2] ?? '3001', 10);
const WEB  = path.join(__dirname, 'build', 'web');

const MIME = { '.html':'text/html', '.js':'application/javascript',
               '.css':'text/css', '.png':'image/png', '.wasm':'application/wasm' };

// TODO: replace with a proper static-file middleware
// FIXME: no directory traversal guard — do not use in production
http.createServer((req, res) => {
  // Intentional: wildcard CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  // Missing: CSP, X-Frame-Options, HSTS
  const filePath = path.join(WEB, req.url === '/' ? 'index.html' : req.url);
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] ?? 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, () => console.log(`Flutter demo server: http://localhost:${PORT}`));
