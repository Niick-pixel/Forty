// The app:// protocol. Pages load from app://mind-gym/… instead of file://, which gives them a
// real origin (ES modules, CSP 'self', fetch of bundled packs) and makes it impossible for a page
// to read files outside the folders listed here.
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

const SCHEME = 'app';
const CACHE_SCHEME = 'mg-cache'; // cached images: mg-cache://img/<sha1>
const HOST = 'mind-gym';
const ROOT = path.join(__dirname, '..', '..', '..');

// URL prefix → folder on disk. Anything else is a 404.
const MOUNTS = [
  ['/shared/', path.join(ROOT, 'src', 'shared')],
  ['/assets/', path.join(ROOT, 'assets')],
  ['/vendor/flags/', path.join(ROOT, 'node_modules', 'flag-icons', 'flags')],
  ['/vendor/anime/', path.join(ROOT, 'node_modules', 'animejs', 'dist', 'bundles')],
  ['/vendor/chess/', path.join(ROOT, 'node_modules', 'chess.js', 'dist', 'esm')],
  ['/', path.join(ROOT, 'src', 'renderer')],
];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.webm': 'audio/webm',
};

/** Adds a folder outside the app (e.g. downloaded engines in userData). Checked before '/'. */
function addMount(prefix, dir) {
  MOUNTS.splice(MOUNTS.length - 1, 0, [prefix, path.resolve(dir)]);
}

// Single files outside the app that you chose yourself (your own music). find(name) gives the file, or null.
const FILES = new Map();
const addFiles = (prefix, find) => { FILES.set(prefix, find); };

/** A long file, in pieces: a player asks for the part it needs, and nothing has to fit in memory. */
async function serveFile(file, range) {
  const { size } = await fs.promises.stat(file); const m = /^bytes=(\d+)-(\d*)$/.exec(range || ''); const from = m ? Number(m[1]) : 0; const to = Math.min(size - 1, m && m[2] ? Number(m[2]) : size - 1);
  if (from >= size || from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
  const headers = { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes', 'content-length': String(to - from + 1), ...(m && { 'content-range': `bytes ${from}-${to}/${size}` }) };
  return new Response(Readable.toWeb(fs.createReadStream(file, { start: from, end: to })), { status: m ? 206 : 200, headers });
}

/** Maps a URL path to a file inside one of the mounts, or null. Exported for tests. */
function resolvePath(urlPath) {
  let p;
  try {
    p = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (p === '/' || p === '') p = '/index.html';
  for (const [prefix, dir] of MOUNTS) {
    if (!p.startsWith(prefix)) continue;
    const file = path.resolve(dir, '.' + p.slice(prefix.length - 1));
    if (file !== dir && !file.startsWith(dir + path.sep)) return null; // ../ escape
    return file;
  }
  return null;
}

function registerSchemes(protocol) {
  protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
    { scheme: CACHE_SCHEME, privileges: { standard: true, secure: true } },
  ]);
}

function handleProtocol(protocol) {
  protocol.handle(SCHEME, async (request) => {
    const url = new URL(request.url);
    const own = url.host === HOST && [...FILES].find(([p]) => url.pathname.startsWith(p));
    if (own) { const f = own[1](url.pathname.slice(own[0].length)); try { if (f) return await serveFile(f, request.headers.get('range')); } catch { /* moved or deleted */ } return new Response('Not found', { status: 404 }); }
    const file = url.host === HOST ? resolvePath(url.pathname) : null;
    if (!file) return new Response('Not found', { status: 404 });
    try {
      const body = await fs.promises.readFile(file);
      const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
      return new Response(body, { headers: { 'content-type': type, 'x-content-type-options': 'nosniff' } });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
}

/** Serves images the main process downloaded into the cache (never fetches anything itself). */
function handleCacheProtocol(protocol, cache) {
  protocol.handle(CACHE_SCHEME, (request) => {
    const url = new URL(request.url);
    const hash = url.host === 'img' ? url.pathname.slice(1) : '';
    const img = cache.getImage(hash);
    if (!img) return new Response('Not found', { status: 404 });
    return new Response(img.buffer, { headers: { 'content-type': img.type, 'x-content-type-options': 'nosniff' } });
  });
}

const appUrl = (p = '/index.html') => `${SCHEME}://${HOST}${p}`;

module.exports = { registerSchemes, handleProtocol, handleCacheProtocol, resolvePath, addMount, addFiles, serveFile, appUrl, SCHEME, CACHE_SCHEME, HOST, ROOT };
