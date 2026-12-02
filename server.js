// SeatLock - zero dependencies. Run: node server.js
const http = require('http'), fs = require('fs'), path = require('path');
const ROWS = 8, COLS = 10, HOLD_MS = 5 * 60 * 1000;
let seats, bookings, seen, mode = 'safe';
const reset = () => {
  seats = Array.from({ length: ROWS * COLS }, (_, i) => ({ id: i + 1, status: 'available', holder: null, expires: 0 }));
  bookings = []; seen = new Map();
};
reset();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sweep = () => { const now = Date.now(); seats.forEach(s => { if (s.status === 'held' && s.expires < now) { s.status = 'available'; s.holder = null; } }); };
setInterval(sweep, 1000);

// HOLD a seat. UNSAFE = check, wait (simulated DB delay), then write -> race condition.
// SAFE = check and write in one step (same idea as: UPDATE seats SET ... WHERE status='available').
async function hold(id, user) {
  const s = seats[id - 1];
  if (!s) return { ok: false, reason: 'invalid seat' };
  if (s.status !== 'available') return { ok: false, reason: 'taken' };
  if (mode === 'unsafe') await sleep(10 + Math.random() * 20);
  s.status = 'held'; s.holder = user; s.expires = Date.now() + HOLD_MS;
  bookings.push({ seat: id, user });
  return { ok: true };
}
// PAY is idempotent: same key twice = charged once.
function pay(id, user, key) {
  if (seen.has(key)) return { ...seen.get(key), repeat: true };
  const s = seats[id - 1];
  const r = (!s || s.status !== 'held' || s.holder !== user) ? { ok: false, reason: 'no active hold' } : (s.status = 'booked', { ok: true });
  seen.set(key, r); return r;
}
function audit() {
  const c = {}; bookings.forEach(b => c[b.seat] = (c[b.seat] || 0) + 1);
  return { duplicates: Object.values(c).reduce((a, n) => a + (n > 1 ? n - 1 : 0), 0), reservations: bookings.length };
}
async function rush(n, k) {
  reset(); const lat = [], t0 = performance.now();
  await Promise.all(Array.from({ length: n }, async (_, i) => {
    const t = performance.now(); await hold(1 + (i % k), 'u' + i); lat.push(performance.now() - t);
  }));
  const ms = performance.now() - t0, a = audit(); lat.sort((x, y) => x - y);
  return { mode, n, k, success: a.reservations, rejected: n - a.reservations, duplicates: a.duplicates,
    rps: Math.round(n / (ms / 1000)), p95: +lat[Math.floor(lat.length * 0.95)].toFixed(2), ms: Math.round(ms) };
}
const send = (res, o, c = 200) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
http.createServer(async (req, res) => {
  const u = req.url.split('?')[0];
  if (!u.startsWith('/api')) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(fs.readFileSync(path.join(__dirname, 'public/index.html'))); }
  let raw = ''; for await (const c of req) raw += c; const b = raw ? JSON.parse(raw) : {};
  if (u === '/api/state') { sweep(); return send(res, { mode, seats: seats.map(s => ({ id: s.id, status: s.status, holder: s.holder, left: s.status === 'held' ? Math.max(0, s.expires - Date.now()) : 0 })) }); }
  if (u === '/api/hold') return send(res, await hold(b.id, b.user));
  if (u === '/api/pay') return send(res, pay(b.id, b.user, b.key));
  if (u === '/api/release') { const s = seats[b.id - 1]; if (s && s.status === 'held' && s.holder === b.user) { s.status = 'available'; s.holder = null; } return send(res, { ok: true }); }
  if (u === '/api/mode') { mode = b.mode === 'unsafe' ? 'unsafe' : 'safe'; return send(res, { mode }); }
  if (u === '/api/rush') return send(res, await rush(b.n, b.k));
  if (u === '/api/reset') { reset(); return send(res, { ok: true }); }
  if (u === '/api/audit') return send(res, audit());
  send(res, { error: 'not found' }, 404);
}).listen(3000, () => console.log('SeatLock running -> http://localhost:3000'));
