// Dependency-free development server:  node server.mjs  ->  http://localhost:5173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';

const root = fileURLToPath(new URL('.', import.meta.url));
const dir = process.argv[2] === 'dist' ? join(root, 'dist') : root;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary' };
createServer(async (req, res) => {
  try {
    let p = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^([/\\]|\.\.)+/, '');
    if (!p || p === '.') p = 'index.html';
    res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' });
    res.end(await readFile(join(dir, p)));
  } catch { res.writeHead(404).end('404'); }
}).listen(5173, '0.0.0.0', () => {
  console.log('Kompyuter:  http://localhost:5173');
  for (const n of Object.values(networkInterfaces()).flat()) if (n.family === 'IPv4' && !n.internal) console.log(`Telefon (bir Wi-Fi):  http://${n.address}:5173`);
});
