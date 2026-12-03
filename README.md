# SeatLock

A ticket-booking system that shows the double-booking bug, then fixes it.

## Run it
1. Install Node.js 18 or newer from https://nodejs.org
2. Open a terminal in this folder
3. `node server.js`
4. Open http://localhost:3000

No `npm install` needed.

## Numbers to note (write down your own, never copy anyone else's)
1. Open the app. Switch to **Unsafe mode**. Set 1000 users, 10 seats. Click **Run rush**. Note: Reserved, Double bookings, Req/s, p95. Run it 3 times.
2. Switch to **Safe mode**. Same settings. Run 3 times. Double bookings should be 0.
3. Bigger test: keep the server running, open a second terminal in this folder and run `node loadtest.js 5000`. It prints the same table over real HTTP. Copy it.
4. Use **Copy results** in the app to save the table.

| Test | Unsafe | Safe |
|---|---|---|
| Double bookings (1000 users, 10 seats) | | |
| Double bookings (5000 requests, loadtest.js) | | |
| Requests/sec | | |
| p95 latency (ms) | | |

Also note your laptop (CPU, RAM) and Node version. Interviewers ask.

## How it works
- Unsafe mode: check the seat, wait a few ms (like a real database call), then write. Many requests pass the check before any write happens.
- Safe mode: check and write happen in one step (the same idea as `UPDATE ... WHERE status='available'` in SQL).
- Holds expire after 5 minutes. Pay is idempotent: the same payment key twice charges once.

## Notes
- Unsafe mode waits 10-30 ms before writing, to imitate a real database call. This creates the race condition on purpose.
- In-app Req/s is not real throughput (no network). Use the loadtest.js numbers for CV.
- After editing server.js, stop the server (Ctrl+C) and start it again.

## Roadmap
- [ ] PostgreSQL with row-level locking (replace in-memory storage)
- [ ] Redis seat holds with TTL expiry
- [ ] Docker Compose (app + database + cache)
- [ ] 3 app instances behind Nginx
- [ ] Failure tests: kill a server or Redis mid-load, verify 0 double bookings
- [ ] CI: automated concurrency test on every commit

## Upgrades (add before putting them on your CV)
PostgreSQL with row locking, Redis seat holds, Docker, GitHub Actions, k6 load tests. This version keeps data in memory and resets when you restart.
