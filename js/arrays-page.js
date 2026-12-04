/**
 * The array walkthrough page.
 *
 * Two live snapshots, both built from real application data:
 *   1. the seat grid for the next screening (a rows × cols 2D array)
 *   2. the movie catalogue (an array of objects) with search, filter and sort
 *      running on the same functions the catalogue page uses
 */

import { GENRES, formatDate, indexToCell, statusOf, timeLabel, venueById } from './data.js';
import {
  bookedIndexesFor,
  catalogueStats,
  filterByGenre,
  getMovie,
  getScreening,
  listBookings,
  listMovies,
  listScreenings,
  searchMovies,
  sortMovies,
  availabilityFor
} from './db.js';
import { SeatStore } from './store.js';
import { buildArrayStrip, paintArray, el } from './ui.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(window.location.search);

/* ------------------------------------------------------------- the seats -- */

const screenings = listScreenings();
const requested = params.get('screening') ? getScreening(params.get('screening')) : null;
const ordered = screenings
  .slice()
  .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

// Prefer the next screening that has not started yet, then any live one.
const screening =
  requested ||
  ordered.find(item => statusOf(item, getMovie(item.movieId)) === 'upcoming') ||
  ordered.find(item => !item.cancelled) ||
  screenings[0];

if (screening) {
  const venue = venueById(screening.venueId);
  const movie = getMovie(screening.movieId);
  const store = new SeatStore({
    rows: venue.rows,
    cols: venue.cols,
    aisleAfter: venue.aisleAfter,
    booked: venue.seeded ? undefined : [],
    price: screening.price
  });
  store.setReservations(
    listBookings().filter(
      booking => booking.screeningId === screening.id && booking.status === 'confirmed'
    )
  );

  const caption = $('snapshot-caption');
  if (caption) {
    caption.textContent = `${movie ? movie.title : 'Campus screening'} · ${formatDate(screening.date, 'day')} · ${timeLabel(screening.time)} · ${venue.name} (${venue.rows} × ${venue.cols})`;
  }

  const diagram = $('grid-diagram');
  if (diagram) {
    diagram.replaceChildren();
    store.grid.forEach((row, rowIndex) => {
      const line = el('div', null, 'diagram-row');
      const label = el('span', String.fromCharCode(65 + rowIndex), 'diagram-label');
      line.append(label);

      row.forEach((state, colIndex) => {
        const cell = el('span', String(state), 'diagram-cell');
        cell.dataset.state = String(state);
        cell.title = `row ${rowIndex}, seat ${colIndex + 1} · ${state}`;
        line.append(cell);
      });

      diagram.append(line);
    });
  }

  const strip = $('array-strip');
  if (strip) {
    const cells = buildArrayStrip(strip, venue);
    paintArray(store, cells, {
      elements: $('lab-elements'),
      available: $('lab-available'),
      booked: $('lab-booked'),
      selected: $('lab-selected'),
      total: $('lab-total'),
      first: $('lab-first')
    });
  }

  const availability = availabilityFor(screening.id);
  const soldOut = $('lab-soldout');
  if (soldOut) soldOut.textContent = availability.soldOut ? 'sold out' : `${availability.available} left`;
}

/* --------------------------------------------------------- the catalogue -- */

const movies = listMovies();
const stats = catalogueStats();

const set = (id, value) => {
  const node = $(id);
  if (node) node.textContent = String(value);
};

set('cat-count', movies.length);
set('cat-genres', GENRES.length);
set('cat-avg', stats.average.toFixed(1));
set('cat-longest', stats.longest ? `${stats.longest.title} (${stats.longest.minutes} min)` : '—');
set('cat-best', stats.best ? `${stats.best.title} (${stats.best.rating.toFixed(1)})` : '—');
set(
  'cat-hours',
  `${Math.round(stats.totalMinutes / 60)}h`
);

/* Live search + sort demo using the same db functions as the site. */

const searchInput = $('demo-search');
const sortSelect = $('demo-sort');
const resultList = $('demo-results');
const resultCount = $('demo-count');
const genreBar = $('demo-genres');

let demoQuery = '';
let demoGenre = 'All';
let demoSort = 'popular';

if (genreBar) {
  ['All', ...GENRES].forEach(genre => {
    const chip = el('button', genre, 'filter-chip');
    chip.type = 'button';
    chip.setAttribute('aria-pressed', String(genre === 'All'));
    chip.addEventListener('click', () => {
      demoGenre = genre;
      genreBar.querySelectorAll('.filter-chip').forEach(item => {
        item.setAttribute('aria-pressed', String(item.textContent === genre));
      });
      paintDemo();
    });
    genreBar.append(chip);
  });
}

if (searchInput) {
  searchInput.addEventListener('input', () => {
    demoQuery = searchInput.value;
    paintDemo();
  });
}

if (sortSelect) {
  sortSelect.addEventListener('change', () => {
    demoSort = sortSelect.value;
    paintDemo();
  });
}

function paintDemo() {
  if (!resultList) return;

  const searched = searchMovies(demoQuery, movies);
  const filtered = filterByGenre(demoGenre, searched);
  const sorted = sortMovies(filtered, demoSort);

  if (resultCount) {
    resultCount.textContent = `${sorted.length} of ${movies.length} movie records`;
  }

  resultList.replaceChildren();
  if (!sorted.length) {
    resultList.append(el('li', 'No records match — the filtered array is empty.', 'demo-empty'));
    return;
  }

  sorted.slice(0, 6).forEach(movie => {
    const item = el('li', null, 'demo-item');
    item.append(
      el('span', movie.title, 'demo-item-title'),
      el('span', `${movie.genres.join(', ')} · ★ ${movie.rating.toFixed(1)} · ${movie.year}`, 'demo-item-meta')
    );
    resultList.append(item);
  });

  if (sorted.length > 6) {
    resultList.append(el('li', `…and ${sorted.length - 6} more`, 'demo-empty'));
  }
}

paintDemo();

/* Keep the console demo honest: this is the same array the page drew. */
window.seatWise = Object.freeze({
  movies,
  screenings,
  stats
});
