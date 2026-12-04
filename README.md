# SeatWise Campus

A multi-page campus movie-night reservation site rebuilt as a small,
dependency-free front end. It is a school presentation project, so the seat
map is deliberately implemented with **arrays**, and the site includes a
dedicated walkthrough page plus a live array inspector.

## Pages

| Page | File | Purpose |
| --- | --- | --- |
| Home | `index.html` | Event landing page, live seat count, how booking works |
| Book seats | `booking.html` | Interactive 6 × 8 seat map, ticket panel, live array inspector |
| My tickets | `tickets.html` | Saved reservations, download and cancel |
| The array | `arrays.html` | Data-model diagrams, method table, code walkthrough |

Navigation is shared across the four pages, with the current page marked with
`aria-current="page"`. A compact menu takes over under 760 px.

## Run it

ES modules need to be served over HTTP (opening the HTML from the file system
will not load the scripts). Any static server works:

```bash
python -m http.server 5173 --bind 127.0.0.1
# then open http://127.0.0.1:5173
```

or

```bash
npx serve .
```

## Structure

```
index.html  booking.html  tickets.html  arrays.html
assets/css/styles.css
assets/js/
  data.js         frozen event/layout config + seat helpers
  store.js        SeatStore: 2D grid, selected array, reservations
  storage.js      validated localStorage load/save
  ui.js           seat map, summary, array-inspector rendering, badges
  tickets.js      ticket card, dialog and .txt download
  site.js         shared navigation + ticket badge
  home.js         home page availability + intro loader
  booking.js      booking page controller
  tickets-page.js My tickets page controller
  arrays-page.js  array walkthrough snapshot
```

Only the page controller relevant to each page is loaded, alongside the shared
`site.js`. All data modules are reused across pages.

## Where the arrays are

| Concept | Array work |
| --- | --- |
| The auditorium | `grid` is a 6 × 8 two-dimensional array, seeded with `Array.from()` |
| Saved tickets | `reservations` is an array of records; `flatMap()` + `forEach()` mark booked cells |
| Your selection | `selected` is a flat array of indexes; `includes()`, `filter()`, `push()` |
| Availability | `grid.flat().filter(state => state !== 2).length` |
| Price | `selected.reduce((sum) => sum + 25, 0)` |
| Labels | `selected.sort((a, b) => a - b).map(indexToLabel)` |
| Auto-pick | runs of free seats are collected, scored, sorted, then copied with `slice()` |
| My tickets totals | `records.reduce(...)` over seats across all bookings |

Open the browser console on the booking page and run `seatWise.store.grid` to
print the live two-dimensional array. `seatWise.store.stats()` shows the
computed counts.

## Functionality

- Pick up to six seats; click a chip to release one.
- **Auto-pick best seats** scans rows using arrays to find the most central pair.
- Reserve with a name, get a reference such as `SW-8F3A91C2D4`.
- My tickets lists browser-saved bookings with download and cancel actions.
- Bookings are shared between tabs and pages through `localStorage`.
- Seat buttons support arrow-key navigation; the nav closes with Escape.
- Reduced-motion preferences disable the intro loader and animations.

## Security / robustness choices

- **Content-Security-Policy** meta tag on every page: scripts only from this
  origin, no inline scripts or handlers, fonts limited to Google Fonts.
- All dynamic text is inserted with `textContent`; nothing user-supplied is
  built with `innerHTML`.
- Stored reservations are treated as untrusted input: JSON is parsed in a
  `try/catch`, every record is schema-checked, seat coordinates are bounds
  checked, duplicate seats and IDs are rejected, and record count and stored
  size are capped.
- Names are trimmed, whitespace-collapsed, stripped of control characters and
  capped at 60 characters.
- Booking references use `crypto.getRandomValues()` with a fallback.
- `navigator.locks` (where supported) keeps two tabs from booking the same seat
  at once; conflicts are re-checked against fresh storage before saving.
- No payment data or accounts; nothing leaves the browser.

## Presentation demo script

1. **Home** — introduce the event and point out the live "seats free" card.
2. **Book seats** — select a few seats, show the chips and total, then scroll to
   the live array inspector: cells change from `0` to `1` in reading order.
3. Click **Auto-pick best seats** and explain the run-scanning + `slice()`.
4. Reserve a ticket; open **My tickets**, download the `.txt`, then cancel it and
   watch the seats return to available.
5. **The array** — walk through the data model, the method table and the four
   code steps. Finish in DevTools with `seatWise.store.grid` and
   `seatWise.store.stats()`.

There is no build step and no server-side component; reservations are stored
only in the browser that made them.
