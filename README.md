# SeatWise Campus

**Find your movie. Claim your seat.**

A campus cinema reservation site for the Campus Film Club, built as a
dependency-free static application. Every film, screening, booking, account
and seat is handled with plain JavaScript arrays — that is the academic point
of the project, and the site is the demonstration.

---

## 1. Run it

There is no build step and no package manager.

```bash
# from this folder
python -m http.server 5173 --bind 127.0.0.1
# open http://127.0.0.1:5173
```

Any static server works (`npx serve`, Live Server, GitHub Pages). Opening
`index.html` straight from disk also works in most browsers, but a local server
is recommended because the site uses ES modules.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@campus.edu.gh` | `Admin@2026` |
| Student | register your own on **Account** | — |

The administrator password is stored as a PBKDF2-SHA256 hash (120 000
iterations, per-record salt), not as plain text.

---

## 2. Pages

| Page | Purpose |
| --- | --- |
| `index.html` | Featured film, countdown, now showing, coming soon, categories, recent, popular, student poll |
| `movies.html` | Catalogue with live search, genre filters and five sort orders |
| `movie.html?id=…` | Film details, screenings with live availability, favourite, ratings and reviews |
| `booking.html?screening=…` | Seat map for one screening, max 6 seats, live array inspector, reservation |
| `tickets.html` | Booking history, digital tickets, download, cancel |
| `account.html` | Register, sign in, profile, favourites, reviews, booking summary |
| `admin.html` | Dashboard, movie CRUD, screening scheduling, booking search, ticket check-in |
| `arrays.html` | The array walkthrough, generated from live data |

## 3. Modules

| Module | Responsibility |
| --- | --- |
| `assets/js/data.js` | Static seed records: venues, genres, movies, screenings, seat helpers |
| `assets/js/storage.js` | Safe JSON storage, text/email validation, record validation, PBKDF2 hashing |
| `assets/js/db.js` | The data layer: collections, availability, bookings, auth, reviews, votes, stats |
| `assets/js/store.js` | `SeatStore` — the rows × cols seat model, selection and auto-pick |
| `assets/js/ui.js` | Seat grid, summary, array strip, toast, badge |
| `assets/js/components.js` | Posters (real artwork with generated fallback), movie cards, ratings, pills, countdowns, screening rows |
| `assets/js/tickets.js` | Digital ticket card, download, confirmation dialog |
| `assets/js/{home,movies,movie,booking,tickets-page,account,admin,arrays-page}.js` | One controller per page |
| `assets/js/site.js` | Shared chrome: mobile nav, account chip, ticket badge |
| `assets/img/` | Official poster artwork for the ten seeded films |
| `tools/fetch-posters.py` | Re-downloads those posters into `assets/img/` |

---

## 4. What works

**Catalogue**
- 10 seeded movies as records, admins can add, edit, feature and delete.
- Real poster artwork for every seeded film, served from `assets/img/` so it
  works offline and inside the page's own CSP. Admin-added films use the
  generated fallback artwork from their accent colours and motif.
- Poster images are studio publicity artwork retrieved from each film's
  Wikipedia page. `tools/fetch-posters.py` re-fetches them; credits are in the
  site footer.
- Search across title, director, cast and genres; genre filter; sort by
  popularity, rating, newest, title or runtime.
- Seeded totals: 10 films, 11 genres, 14 screenings, 3 venues, 10 seats × 8 rooms.

**Screening and booking**
- One record per screening, so a film can play several times in different rooms.
- Status derived from the clock: upcoming / ongoing / finished / cancelled.
- Availability per screening includes seeded occupancy and confirmed bookings.
- Seat map is a two-dimensional array sized by the venue (6×8, 5×6, 4×6).
- Maximum 6 seats, booked seats disabled, keyboard arrow navigation.
- Availability is re-read at save time, so a taken seat is refused.
- Booking reference, digital ticket, download, cancellation with seat release.

**Student account**
- Registration with validation and a password-strength rule.
- PBKDF2-SHA256 password hashing with a per-user salt.
- 12-hour session, role on the record, favourites, reviews, one vote per student.

**Administrator**
- Role-gated dashboard: students, movies, screenings, bookings, seats, revenue.
- Movie add / edit / delete / feature, with a guard against deleting a film that
  has confirmed bookings.
- Screening create / cancel / delete, with a venue-and-time clash check.
- Booking search and screening filter, cancel, manual check-in.
- Ticket verification by reference, with duplicate check-in blocked.

**Not implemented, deliberately**
- No payment. The site says "pay at the door" everywhere and never fakes a receipt.
- No trailer playback. Film records have no video field, so no player is shown.
- No scannable QR code. Tickets carry a barcode-style stub and a typed reference;
  the admin checks that reference. Calling the stub a QR code would be false.
- No waitlist for sold-out screenings; the booking page tells students to pick
  another screening of the same film instead.

---

## 5. Practical Implementation of Arrays in SeatWise

Every array below is a real structure in the running application. The code
excerpts are taken from the final files, not written for the report.

### 5.1 One-dimensional arrays

| Array | Stores | Used by |
| --- | --- | --- |
| `GENRES` | 11 genre names | Category chips, genre filter, admin checkboxes |
| `INITIAL_BOOKED` | Flat indexes of seats sold before the demo | Main-hall availability |
| `store.selected` | Flat seat indexes currently chosen | Selection, total, booking payload |
| `store.baseBooked` | Flat indexes already occupied for a screening | Grid rebuild |
| `bookedIndexesFor(id)` | Result of seeding + bookings, flattened | Availability checks, seat map |
| `votes` (stored) | `{ userId, movieId }` records | Student poll |

```js
// data.js — a single array of strings
export const GENRES = [
  'Action', 'Adventure', 'Animation', 'Comedy', 'Drama', 'Family',
  'Horror', 'Musical', 'Romance', 'Sci-Fi', 'Thriller'
];

// store.js — selection is one array of indexes, and removing is a filter
toggle(index) {
  if (this.isBooked(index)) return { ok: false, reason: 'booked' };
  if (this.selected.includes(index)) {
    this.selected = this.selected.filter(item => item !== index);
  } else if (this.selected.length < this.maxSeats) {
    this.selected.push(index);
  }
  this.sync();
  return { ok: true };
}
```

### 5.2 Two-dimensional arrays

The seat map is the academic centrepiece. Each venue stores its own shape, and
the grid is built from that shape rather than from a constant:

```js
// store.js — rows, each an array of seats
this.grid = Array.from({ length: rows }, () => new Array(cols).fill(AVAILABLE));

// db.js — rebuild the grid for one screening
const grid = Array.from({ length: venue.rows }, () => new Array(venue.cols).fill(AVAILABLE));
bookedIndexesFor(screeningId).forEach(index => {
  const row = Math.floor(index / venue.cols);
  const col = index % venue.cols;
  grid[row][col] = BOOKED;
});
```

Nested iteration rebuilds state and repaints the room:

```js
// store.js
this.grid.forEach(row => row.fill(AVAILABLE));
this.selected.forEach(index => {
  const [row, col] = indexToCell(index, this.layout.cols);
  this.grid[row][col] = SELECTED;
});

// ui.js — traversal per row, then per seat
buttons.forEach((button, index) => {
  const [row, col] = indexToCell(index, store.layout.cols);
  const state = store.grid[row][col];
  button.classList.toggle('booked', state === BOOKED);
});
```

### 5.3 Arrays of objects

```js
// data.js — one object per movie, one per screening
export const MOVIES = [{ id: 'dune-2', title: 'Dune: Part Two', year: 2024,
  minutes: 166, cert: 'PG-13', genres: ['Sci-Fi', 'Adventure'], rating: 8.5,
  /* … */ accent: ['#c8874a', '#241308'], motif: 'sun' }];

export const SCREENINGS = [{ id: 'sc-1204-1900', movieId: 'dune-2',
  date: '2026-12-04', time: '19:00', venueId: 'aud-900', price: 25 }];

// db.js — a booking is an object holding an array of [row, col] pairs
const booking = {
  id: makeBookingId(),
  screeningId, movieId: screening.movieId,
  name: cleanName(name), email: cleanEmail(email),
  seats: [[1, 1], [1, 2]], price: screening.price,
  status: 'confirmed', checkedIn: false,
  createdAt: new Date().toISOString()
};
```

### 5.4 Array operations in real features

| Operation | Code in the project | Feature it powers |
| --- | --- | --- |
| Creation | `Array.from({length: rows}, () => new Array(cols).fill(0))` | Seat grid |
| Traversal | `movies.forEach(movie => grid.append(movieCard(movie)))` | Catalogue, rails, admin tables |
| Search | `movies.filter(m => [m.title, m.director, ...m.cast, ...m.genres].join(' ').toLowerCase().includes(needle))` | Search box |
| Filter | `movies.filter(m => m.genres.includes(genre))` | Genre chips |
| Sort | `sorted.sort((a, b) => b.rating - a.rating)` on a `slice()` copy | Rating / popularity / newest |
| Insert | `bookings.push(booking)`, `movies.push(clean)` | Reservations, new films |
| Remove | `list.filter(item => item.id !== id)` | Deletes, seat de-selection |
| Update | `bookings.map(b => b.id === id ? { ...b, status: 'cancelled' } : b)` | Cancel, check-in, edit |
| Count | `grid.flat().filter(s => s !== BOOKED).length` | "28 seats left", dashboard |
| Min / max | `movies.reduce((a, b) => b.minutes > a.minutes ? b : a)` | Longest / best-rated film |
| Flatten | `bookings.flatMap(b => b.seats)` | Turning tickets into occupied seats |
| Slice | `best.slice(offset, offset + size)` | Auto-pick adjacent seats |

```js
// db.js — count, then clamp, then derive the label
export function availabilityFor(screeningId) {
  const venue = venueById(getScreening(screeningId).venueId);
  const booked = bookedIndexesFor(screeningId).length;
  const total = venue.rows * venue.cols;
  return { total, booked, available: Math.max(0, total - booked), soldOut: booked >= total };
}

// db.js — the duplicate-booking guard, before insertion
const occupied = bookedIndexesFor(screeningId);
const clash = cleanSeats.some(([row, col]) =>
  occupied.includes(cellToIndex(row, col, venue.cols))
);
if (clash) return { ok: false, reason: 'taken' };
```

### 5.5 Where to look for each concept

| Concept | File | Line area |
| --- | --- | --- |
| 2D grid creation | `assets/js/store.js` | constructor |
| Nested traversal | `assets/js/store.js` → `sync()`, `assets/js/ui.js` → `paintSeats()` |
| Search / filter / sort | `assets/js/db.js` → `searchMovies`, `filterByGenre`, `sortMovies` |
| Insert / remove / update | `assets/js/db.js` → `createBooking`, `cancelBooking`, `saveMovie` |
| Flatten / reduce | `assets/js/db.js` → `bookedIndexesFor`, `catalogueStats` |
| Live demonstration | `arrays.html`, and `window.seatWise` in the console |

Open the console on `booking.html` and inspect the model:

```js
seatWise.store.grid          // the 2D seat array
seatWise.store.flat          // every cell in reading order
seatWise.store.selected      // chosen seat indexes
seatWise.store.stats()       // counts and total price
seatWise.store.bestBlock(2)  // indexes of the best adjacent pair
```

---

## 6. Security and its honest limits

Implemented:

- **Password hashing** — PBKDF2-SHA256, 120 000 iterations, 16-byte random salt,
  256-bit derived key. No plain password is stored or logged.
- **Validation** — every stored record is re-validated on read: booking shape,
  seat bounds against the venue, duplicate seats, name cleaning, email format,
  password strength, title/year/runtime/rating ranges.
- **Duplicate booking prevention** — occupied seats are recomputed from storage
  at save time and the write is refused if any chosen seat is taken.
- **Cancellation rules** — a checked-in ticket cannot be cancelled, and a
  student cannot cancel another student's booking.
- **Role check** — the dashboard requires `role === 'admin'` on the signed-in
  record, and admin-only navigation is hidden for students.
- **XSS defence** — all dynamic text goes through `textContent`; there is no
  `innerHTML` with user data. A strict CSP is set on every page
  (`script-src 'self'`, no inline script, `object-src 'none'`).
- **Storage hardening** — JSON is parsed defensively, values are size-capped,
  and the app falls back to memory if storage is blocked.

**Limits you must state if asked.** This build has no server. That means:

- The "session" is a record in `localStorage`, so the role check runs in the
  browser and can be bypassed by anyone who edits storage. It is a UI gate, not
  real authorisation.
- Password hashes are local, so they protect against reading a password back but
  not against someone with the device.
- Availability is re-checked in the same storage the UI reads, which prevents
  clashes between tabs on one device — not between different devices.
- There is no SQL layer, so there is no SQL injection to defend against; a
  server build would move every check in `db.js` into the API and use bound
  queries.

Making this genuinely multi-user needs a backend (accounts, sessions, a
database with a unique constraint on `(screeningId, seat)`, and server-side seat
checks). Nothing in the UI pretends otherwise.

---

## 7. Testing performed

Checked in a real browser against the running server:

1. Register a student — validation, hashing, session, campus-email badge. ✅
2. Sign in with a wrong password — refused with a message. ✅
3. Search "parasite" — 10 → 1 result. ✅
4. Filter by Animation — 2 results; clear — back to 10. ✅
5. Movie detail with two screenings of the same film. ✅
6. Select two seats — summary and total update (GH₵ 50). ✅
7. Reserve both seats — booking saved, reference issued, dialog shown. ✅
8. Reload — those seats are booked and disabled. ✅
9. Booked seat clicked — nothing selected (button disabled). ✅
10. Cancel booking — status cancelled, seats released, badge resets. ✅
11. Tickets page — reference, seats, venue, total, runtime correct. ✅
12. Student opens `admin.html` — gate shown, admin link hidden. ✅
13. Admin signs in, dashboard totals: 1 student, 10 movies, 14 screenings. ✅
14. Admin adds a film — catalogue becomes 11. ✅
15. Admin schedules a screening — 15 screenings; clash check in place. ✅
16. Verify a reference — valid ticket with seats and venue. ✅
17. Check in, then verify again — "Already checked in — duplicate entry blocked." ✅
18. Arrays page snapshot — 48 cells, 40 available, first free index 0 → A1. ✅
19. Mobile at 430 px — no horizontal overflow on home, catalogue, booking, admin; menu opens and closes on Escape. ✅
20. Real posters — all 10 catalogue images and 13 rail images load (`naturalWidth > 0`), no broken files, no layout shift or overflow. ✅

Every module was also compiled individually with `bun build --target browser`.

---

## 8. Notes for the presentation

- `arrays.html` is generated from live storage, so booking a seat first and
  reloading that page shows the changed numbers.
- The array inspector on `booking.html` shows each `grid.flat()` cell with its
  value, and updates as you click.
- `seatWise` is exposed on the booking and arrays pages for console demos.
- The demo administrator can add a film and schedule it, which exercises
  insertion and sorting in front of the class in under a minute.
