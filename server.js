import http from 'node:http';
import { URL } from 'node:url';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const API = process.env.SCRAPER_API_BASE || 'http://160.19.167.234:10431';
const PORT = Number(process.env.PORT || 4173);
const PUBLIC_DIR = new URL('./public/', import.meta.url);
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (requestUrl.pathname === '/api/categories' && req.method === 'GET') {
    try {
      const upstream = await fetch(`${API}/api/scraper/categories`, { signal: AbortSignal.timeout(12000) });
      const body = await upstream.text();
      res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' });
      return res.end(body);
    } catch (err) {
      res.writeHead(502, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      const detail = err?.name === 'TimeoutError'
        ? 'Layanan kategori melewati batas waktu.'
        : 'Server Tool-Down tidak dapat menghubungi API kategori. Periksa koneksi keluar dan alamat SCRAPER_API_BASE.';
      return res.end(JSON.stringify({ detail }));
    }
  }
  if (requestUrl.pathname === '/api/scrape' && req.method === 'POST') {
    let raw = '';
    req.setEncoding('utf8');
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 12000) { res.writeHead(413); return res.end('Permintaan terlalu besar.'); }
    }
    try {
      const { category, url, provider } = JSON.parse(raw || '{}');
      if (typeof category !== 'string' || typeof url !== 'string' || !url.trim()) {
        res.writeHead(400, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ detail: 'Kategori dan URL wajib diisi.' }));
      }
      const upstreamUrl = new URL(`${API}/api/scraper/${encodeURIComponent(category)}`);
      upstreamUrl.searchParams.set('url', url.trim());
      if (provider && provider !== 'auto') upstreamUrl.searchParams.set('provider', provider);
      const upstream = await fetch(upstreamUrl, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(90000) });
      const body = await upstream.text();
      res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' });
      return res.end(body);
    } catch (err) {
      res.writeHead(502, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ detail: err?.name === 'TimeoutError' ? 'Layanan terlalu lama merespons. Coba lagi.' : 'Tidak dapat menghubungi layanan scraper.' }));
    }
  }
  if (req.method === 'GET' && (requestUrl.pathname === '/' || ['/index.html', '/styles.css', '/app.js'].includes(requestUrl.pathname))) {
    try {
      const file = requestUrl.pathname === '/' ? 'index.html' : requestUrl.pathname.slice(1);
      const content = await readFile(new URL(file, PUBLIC_DIR));
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      return res.end(content);
    } catch {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Berkas aplikasi tidak dapat dibaca.');
    }
  }
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('Tidak ditemukan');
});

server.listen(PORT, () => console.log(`Tool-Down API proxy listening on ${PORT}`));
