# SeatLock

A seat reservation system in Node.js, modeled on train ticket booking, that **reproduces a duplicate-booking bug and fixes it**. When many passengers compete for the same seat at once, a naive system sells that one seat to several people. SeatLock shows the bug, fixes it with an atomic check-and-reserve step, and measures the difference.

## The problem

In train ticket and flash-sale systems, thousands of users try to book the same few seats at the same moment. A naive program checks "is this seat free?" for all of them before any booking is saved, so every user passes the check and the same seat is booked many times.

## What it does

- Seat grid web UI: hold a seat, then pay or release it
- Seat holds expire automatically after 5 minutes
- Idempotent payments: sending the same payment key twice charges only once
- **Unsafe mode** reproduces the duplicate-booking bug on purpose
- **Safe mode** fixes it with one atomic check-and-reserve step
- Rush test that fires many simultaneous booking attempts and reports duplicates, requests/sec and p95 latency
- `loadtest.js` runs the same test over real HTTP

## Results

| Test | Unsafe mode | Safe mode |
|---|---|---|
| In-app rush: 1,000 users, 10 seats (duplicate bookings) | 990 (all 5 runs) | 0 (all 6 runs) |
| Over HTTP: 5,000 requests, 200 concurrent, 20 seats (duplicate bookings) | 136, 157, 157 (3 runs) | 0 (all 3 runs) |
| Over HTTP: throughput | n/a | ~1,490 req/s (1,539 / 1,573 / 1,345) |
| Over HTTP: p95 latency | n/a | ~190 ms (186 / 172 / 211) |

The in-app rush calls the booking function directly, with no network, so its requests/sec is not a realistic throughput figure. Use the HTTP numbers for performance.
## How it works

- **Unsafe mode:** check the seat, wait 10 to 30 ms (imitating a database call), then write. Many requests pass the check before any write happens, so one seat is booked many times.
- **Safe mode:** the check and the write happen as one step, with no gap another request can slip into. This is the same idea as `UPDATE ... WHERE status='available'` in SQL.
- **Holds:** a held seat returns to sale if it isn't paid for within 5 minutes.
- **Payments:** each payment has a key. A repeated key returns the first result instead of charging again.

## Run it

1. Install Node.js 18 or newer from https://nodejs.org
2. Download or clone this repo and open a terminal in its folder
3. Run `node server.js`
4. Open http://localhost:3000

No `npm install` is needed, because there are no dependencies.

To run the HTTP load test, keep the server running, open a second terminal in the same folder and run:

```
node loadtest.js 5000
```

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/state` | Seat grid and current mode |
| POST | `/api/hold` | Hold a seat |
| POST | `/api/pay` | Pay for a held seat (idempotent) |
| POST | `/api/release` | Release a held seat |
| POST | `/api/mode` | Switch between safe and unsafe mode |
| POST | `/api/rush` | Run an in-app rush test |
| POST | `/api/reset` | Reset all seats |
| GET | `/api/audit` | Count reservations and duplicate bookings |

## Limitations

- Data is stored in memory and is lost when the server restarts
- The atomic fix protects a single server only. Several servers need the lock in a shared database
- Unsafe mode adds an artificial delay to create the race condition on purpose, so the exact duplicate counts depend on my setup

## Roadmap (not built yet)

- [ ] PostgreSQL with row-level locking
- [ ] Redis seat holds with TTL expiry
- [ ] Docker Compose
- [ ] Multiple app instances behind Nginx
- [ ] Failure tests that kill a server mid-load and check for zero duplicate bookings
- [ ] CI that runs a concurrency test on every commit

## Tech stack

Node.js, JavaScript, REST APIs, HTML/CSS
