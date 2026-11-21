// Tiny static server so the library can be opened from any device on your network.
//   node _system/serve.mjs            (or double-click start-server.bat)
// Serves the movies folder at "/", and the series folder (config.json) at "/Series/", with Range support so video seeking works.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CFG = (() => { try { return JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8')); } catch { return {}; } })();
const PORT = +process.env.PORT || 8080;
const HOST = process.env.HOST || '0.0.0.0'; // set HOST=127.0.0.1 to keep it on this PC only
const MOVIES = path.resolve(HERE, '..'), SERIES = CFG.seriesDir ? path.resolve(CFG.seriesDir) : path.join(MOVIES, '_no-series');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.ts': 'video/mp2t',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp',
  '.avif': 'image/avif', '.bmp': 'image/bmp', '.mov': 'video/quicktime', '.svg': 'image/svg+xml',
};

function resolve(urlPath) {
  const p = decodeURIComponent(urlPath.split('?')[0]);
  let root = MOVIES, rel = p;
  if (p === '/Series' || p.startsWith('/Series/')) { root = SERIES; rel = p.slice('/Series'.length); }
  if (rel === '/' || rel === '') rel = root === MOVIES ? '/MoviesApp.html' : '/index.html';
  const file = path.resolve(root, '.' + path.sep + rel.replace(/\//g, path.sep));
  return file.startsWith(root + path.sep) ? file : null; // blocks ../ escapes
}

// ---- delete (only from this PC): POST /api/delete  { kind: 'movie'|'series', id, paths:[...] | folder }
// Files go to the Windows Recycle Bin, then the entry is removed from movies-data.js / series-data.js.
const PLAYABLE = /\.(mp4|mkv|ts|avi|m4v|webm|rar|zip|7z)$/i;
const isLocal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
function recycle(target, isDir) {
  const fn = isDir ? 'DeleteDirectory' : 'DeleteFile';
  const ps = `Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::${fn}($env:DEL_TARGET,'OnlyErrorDialogs','SendToRecycleBin')`;
  execFileSync('powershell', ['-NoProfile', '-Command', ps], { env: { ...process.env, DEL_TARGET: target } });
}
function dropFromData(file, key, id) {
  const w = {}; vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window: w });
  const next = (w[key] || []).filter(x => x.id !== id);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').split('\n')[0] + '\nwindow.' + key + ' = ' + JSON.stringify(next, null, 1) + ';\n');
}
function handleDelete(req, res) {
  const reply = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (!isLocal(req)) return reply(403, { error: 'Delete is only allowed from the PC that runs the server.' });
  let body = ''; req.on('data', d => body += d); req.on('end', () => {
    try {
      const { kind, id, paths, folder } = JSON.parse(body);
      const root = kind === 'series' ? SERIES : MOVIES;
      const inside = rel => { const f = path.resolve(root, rel.replace(/\//g, path.sep)); if (!f.startsWith(root + path.sep)) throw new Error('bad path'); return f; };
      const deleted = [];
      if (kind === 'series') {
        const dir = inside(folder); if (path.dirname(dir) !== root) throw new Error('not a series folder');
        if (fs.existsSync(dir)) { recycle(dir, true); deleted.push(dir); }
      } else for (const rel of paths) {
        const f = inside(rel); if (!PLAYABLE.test(f)) throw new Error('not a video file');
        if (fs.existsSync(f)) { recycle(f, false); deleted.push(f); }
      }
      dropFromData(path.join(HERE, kind === 'series' ? 'series-data.js' : 'movies-data.js'), kind === 'series' ? 'SERIES' : 'MOVIES', id);
      console.log('Deleted (Recycle Bin):', deleted.join(' | '));
      reply(200, { ok: true, deleted });
    } catch (e) { console.log('Delete failed:', e.message); reply(500, { error: e.message }); }
  });
}

// ---- update / sync (only from this PC): POST /api/update starts the scan, GET /api/update-status reports progress.
// Runs update-movies.mjs -> update-series.mjs -> update-actors.mjs one after another (same as update-movies.bat).
const STEPS = [['Movies', 'update-movies.mjs'], ['Series', 'update-series.mjs'], ['Actors', 'update-actors.mjs']];
const job = { running: false, step: 0, steps: STEPS.map(s => s[0]), log: [], ok: null, failed: [], started: 0, finished: 0 };
function addLog(chunk) {
  for (const line of String(chunk).split(/\r?\n/)) if (line.trim()) job.log.push(line.trimEnd());
  if (job.log.length > 300) job.log.splice(0, job.log.length - 300);
}
function runStep(i) {
  if (i >= STEPS.length) { job.running = false; job.ok = job.failed.length === 0; job.finished = Date.now(); return; }
  job.step = i; addLog(`=== ${STEPS[i][0]} ===`);
  const p = spawn(process.execPath, [STEPS[i][1]], { cwd: HERE });
  p.stdout.on('data', addLog); p.stderr.on('data', addLog);
  p.on('error', e => { addLog('Could not start: ' + e.message); job.failed.push(STEPS[i][0]); runStep(i + 1); });
  p.on('close', code => { if (code) { job.failed.push(STEPS[i][0]); addLog(`*** ${STEPS[i][0]} step failed (exit ${code}) ***`); } runStep(i + 1); });
}
function handleUpdate(req, res) {
  const reply = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (!isLocal(req)) return reply(403, { error: 'Update is only allowed from the PC that runs the server.' });
  if (!job.running) { Object.assign(job, { running: true, step: 0, log: [], ok: null, failed: [], started: Date.now(), finished: 0 }); runStep(0); }
  reply(200, job);
}

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/delete') return handleDelete(req, res);
  if (req.method === 'POST' && req.url === '/api/update') return handleUpdate(req, res);
  if (req.url === '/api/update-status') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(job)); }
  if (req.url === '/api/ping') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ canDelete: isLocal(req), canUpdate: isLocal(req), updating: job.running })); }
  const file = resolve(req.url);
  if (!file) { res.statusCode = 403; return res.end('Forbidden'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.statusCode = 404; return res.end('Not found'); }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (/\.(js|html)$/i.test(file)) { res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': 'no-cache' }); return req.method === 'HEAD' ? res.end() : fs.createReadStream(file).pipe(res); } // data files must be fresh after an update
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    let start = 0, end = st.size - 1;
    if (range) {
      if (range[1] !== '') start = +range[1];
      if (range[2] !== '') end = Math.min(+range[2], st.size - 1);
      if (range[1] === '' && range[2] !== '') { start = Math.max(st.size - +range[2], 0); end = st.size - 1; }
      if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
    } else {
      res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': st.size });
    }
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
}).listen(PORT, HOST, () => {
  console.log('Library is running. Open one of these:\n');
  console.log(`  This PC:        http://localhost:${PORT}/`);
  if (HOST === '0.0.0.0') for (const list of Object.values(os.networkInterfaces()))
    for (const i of list) if (i.family === 'IPv4' && !i.internal) console.log(`  Phone / TV / other PC on the same Wi-Fi:  http://${i.address}:${PORT}/`);
  console.log('\nKeep this window open. Ctrl+C to stop.');
});
