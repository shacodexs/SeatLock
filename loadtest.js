// Real HTTP load test. Run (server must be running): node loadtest.js 5000
const B = 'http://localhost:3000', N = +process.argv[2] || 5000, K = 20, C = 200;
const post = (p, b) => fetch(B + p, { method: 'POST', body: JSON.stringify(b || {}) }).then(r => r.json());
async function run(mode) {
  await post('/api/mode', { mode }); await post('/api/reset');
  await Promise.all(Array.from({ length: C }, () => fetch(B + '/api/audit').then(r => r.json())));
  let i = 0; const lat = [], t0 = performance.now();
  await Promise.all(Array.from({ length: C }, async () => {
    while (i < N) { const n = i++, t = performance.now(); await post('/api/hold', { id: 1 + (n % K), user: 'u' + n }); lat.push(performance.now() - t); }
  }));
  const s = (performance.now() - t0) / 1000; lat.sort((a, b) => a - b);
  const a = await fetch(B + '/api/audit').then(r => r.json());
  return { mode, requests: N, seats_contested: K, reservations: a.reservations, double_bookings: a.duplicates,
    req_per_sec: Math.round(N / s), p95_ms: +lat[Math.floor(lat.length * 0.95)].toFixed(1) };
}
(async () => { const rows = []; for (const m of ['unsafe', 'safe']) rows.push(await run(m)); console.table(rows); })();
