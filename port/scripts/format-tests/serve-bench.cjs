// Serves the bench page and a folder of encoded test files on the local network, for a phone on the same Wi-Fi.
// Usage: node scripts/format-tests/serve-bench.cjs <folder> [port]   (folder must hold manifest.json and the files)
// Prints the address to open on the phone. Only this folder is served; nothing is uploaded or published.
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const folder = path.resolve(process.argv[2] ?? '');
const port = Number(process.argv[3] ?? 8800);
const page = path.join(__dirname, 'bench-page.html');
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.webm': 'video/webm', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.jxl': 'image/jxl' };
http.createServer((req, res) => {
  // Only a plain file name directly inside the folder is served: no separators, no dot names.
  let name;
  try { name = decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1)); } catch { res.writeHead(400); res.end(); return; }
  const isPage = name === '' || name === 'index.html';
  if (!isPage && (!/^[A-Za-z0-9._-]+$/.test(name) || name.startsWith('.'))) { res.writeHead(404); res.end(); return; }
  const file = isPage ? page : path.join(folder, path.basename(name));
  if (!isPage && (path.dirname(file) !== folder || !fs.existsSync(file))) { res.writeHead(404); res.end(); return; }
  const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(port, '0.0.0.0', () => {
  for (const ifs of Object.values(os.networkInterfaces()).flat()) {
    if (ifs && ifs.family === 'IPv4' && !ifs.internal) console.log(`open on the phone: http://${ifs.address}:${port}/`);
  }
  console.log(`serving ${folder} on port ${port}`);
});
