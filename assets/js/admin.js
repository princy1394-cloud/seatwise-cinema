/**
 * Administrator dashboard.
 *
 * The gate is a role check on the signed-in record, not a hidden link: every
 * mutating function re-checks the session through db.js. In a server-backed
 * build this check would live in the API, not the client — see README.
 */

import {
  GENRES,
  VENUES,
  durationLabel,
  formatDate,
  statusOf,
  timeLabel,
  venueById
} from './data.js';
import {
  cancelBooking,
  cancelScreening,
  checkInBooking,
  currentUser,
  dashboardStats,
  deleteMovie,
  deleteScreening,
  findBooking,
  getMovie,
  isAdmin,
  listBookings,
  listMovies,
  listScreenings,
  listUsers,
  saveMovie,
  saveScreening,
  screeningsForMovie,
  setFeatured,
  availabilityFor
} from './db.js';
import { seatList } from './tickets.js';
import { el, showToast } from './ui.js';

const $ = id => document.getElementById(id);

const user = currentUser();
const admin = isAdmin();

// Declared before init() runs: these are read while painting the tables.
let bookingQuery = '';
let bookingScreening = 'all';
let lastVerified = null;

if (!admin) {
  $('admin-app').hidden = true;
  $('admin-gate').hidden = false;
  $('gate-title').textContent = user ? 'Administrators only' : 'Sign in to open the dashboard';
  $('gate-text').textContent = user
    ? `Signed in as ${user.email} (${user.role}). This area needs an administrator account.`
    : 'Use the demo administrator account to manage movies, screenings and tickets.';
  const link = $('gate-link');
  link.textContent = user ? 'Back to my account' : 'Sign in as administrator';
  link.href = user ? 'account.html' : 'account.html?mode=login';
} else {
  $('admin-gate').hidden = true;
  $('admin-app').hidden = false;
  init();
}

function tbody(id) {
  const node = $(id);
  if (!node) return null;
  return node;
}

function cell(text) {
  return el('td', text);
}

function actionButton(label, className, onClick) {
  const button = el('button', label, className);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

/* ------------------------------------------------------------------ tabs -- */

function bindTabs() {
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach(item => {
        item.setAttribute('aria-selected', String(item === tab));
      });
      document.querySelectorAll('.admin-panel').forEach(panel => {
        panel.hidden = panel.id !== tab.dataset.panel;
      });
    });
  });
}

/* -------------------------------------------------------------- overview -- */

function paintOverview() {
  const stats = dashboardStats();
  const set = (id, value) => {
    const node = $(id);
    if (node) node.textContent = String(value);
  };

  set('stat-students', stats.students);
  set('stat-movies', stats.movies);
  set('stat-screenings', stats.screenings);
  set('stat-bookings', stats.bookings);
  set('stat-seats', stats.seatsBooked);
  set('stat-available', stats.available);
  set('stat-revenue', `GH₵ ${stats.revenue}`);
  set('stat-checked', `${stats.checkedIn} / ${stats.bookings}`);

  const rows = tbody('recent-rows');
  if (rows) {
    rows.replaceChildren();
    if (!stats.recent.length) {
      const row = el('tr');
      const empty = cell('No reservations yet.');
      empty.colSpan = 5;
      row.append(empty);
      rows.append(row);
    }
    stats.recent.forEach(booking => {
      const screening = listScreenings().find(item => item.id === booking.screeningId);
      const movie = screening ? getMovie(screening.movieId) : null;
      const row = el('tr');
      row.append(
        cell(booking.id),
        cell(booking.name),
        cell(movie ? movie.title : '—'),
        cell(`${booking.seats.length} seat${booking.seats.length === 1 ? '' : 's'}`),
        cell(booking.checkedIn ? 'Checked in' : 'Not arrived')
      );
      rows.append(row);
    });
  }

  const occupancy = $('occupancy-list');
  if (occupancy) {
    occupancy.replaceChildren();
    listScreenings()
      .slice()
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
      .forEach(screening => {
        const movie = getMovie(screening.movieId);
        const availability = availabilityFor(screening.id);
        const share = Math.round((availability.booked / availability.total) * 100);

        const row = el('div', null, 'occupancy-row');
        const head = el('div', null, 'occupancy-head');
        head.append(
          el('span', `${movie ? movie.title : '—'} · ${formatDate(screening.date, 'day')} ${timeLabel(screening.time)}`, 'occupancy-title'),
          el('span', `${availability.booked}/${availability.total} · ${share}%`, 'occupancy-count')
        );
        const track = el('div', null, 'occupancy-track');
        const bar = el('span', null, 'occupancy-bar');
        bar.style.width = `${share}%`;
        track.append(bar);
        row.append(head, track);
        occupancy.append(row);
      });
  }
}

/* ---------------------------------------------------------------- movies -- */

const movieForm = $('movie-form');
const MOTIFS = ['sun', 'rings', 'grid', 'burst', 'eye', 'orbit', 'spire', 'wave', 'arch'];
const ACCENTS = [
  ['#c8874a', '#241308'],
  ['#9db4cf', '#0a121c'],
  ['#d3719a', '#1d1428'],
  ['#9bb089', '#131c15'],
  ['#a583cd', '#120e1f']
];

function paintMovies() {
  const rows = tbody('admin-movies');
  if (!rows) return;
  rows.replaceChildren();

  listMovies().forEach(movie => {
    const row = el('tr');
    const screenings = screeningsForMovie(movie.id).length;

    const title = el('td');
    title.append(el('strong', movie.title), el('span', movie.genres.join(' · '), 'admin-cell-note'));

    const actions = el('td', null, 'admin-row-actions');
    actions.append(
      actionButton('Edit', 'admin-mini', () => startEdit(movie)),
      actionButton(movie.featured ? 'Unfeature' : 'Feature', 'admin-mini', () => {
        setFeatured(movie.featured ? '' : movie.id);
        showToast(movie.featured ? 'Featured movie cleared.' : `${movie.title} is now featured.`);
        paintAll();
      }),
      actionButton('Delete', 'admin-mini is-danger', () => {
        const result = deleteMovie(movie.id);
        if (!result.ok) {
          showToast(result.error);
          return;
        }
        showToast(`${movie.title} removed.`);
        paintAll();
      })
    );

    row.append(
      title,
      cell(String(movie.year)),
      cell(movie.cert),
      cell(movie.rating.toFixed(1)),
      cell(`${screenings}`),
      actions
    );
    rows.append(row);
  });
}

function fillGenreOptions(selected = []) {
  const select = $('movie-genres');
  if (!select.__filled) {
    select.replaceChildren();
    GENRES.forEach(genre => {
      const option = el('option', genre);
      option.value = genre;
      select.append(option);
    });
    select.__filled = true;
  }
  Array.from(select.options).forEach(option => {
    option.selected = selected.includes(option.value);
  });
}

function startEdit(movie) {
  $('movie-id').value = movie.id;
  $('movie-title').value = movie.title;
  $('movie-year').value = String(movie.year);
  $('movie-minutes').value = String(movie.minutes);
  $('movie-cert').value = movie.cert;
  $('movie-rating').value = String(movie.rating);
  $('movie-director').value = movie.director;
  $('movie-synopsis').value = movie.synopsis;
  $('movie-featured').checked = movie.featured;
  fillGenreOptions(movie.genres);
  $('movie-form-title').textContent = `Editing ${movie.title}`;
  $('movie-cancel-edit').hidden = false;
  $('movie-title').focus();
  window.scrollTo({ top: $('movie-form').offsetTop - 80, behavior: 'smooth' });
}

function resetMovieForm() {
  if (!movieForm) return;
  movieForm.reset();
  $('movie-id').value = '';
  $('movie-form-title').textContent = 'Add a movie';
  $('movie-cancel-edit').hidden = true;
  $('movie-form-error').hidden = true;
  fillGenreOptions([]);
}

if (movieForm) {
  fillGenreOptions([]);

  $('movie-cancel-edit').addEventListener('click', resetMovieForm);

  movieForm.addEventListener('submit', event => {
    event.preventDefault();
    const errorSlot = $('movie-form-error');
    errorSlot.hidden = true;

    const id = $('movie-id').value;
    const genres = Array.from($('movie-genres').selectedOptions).map(option => option.value);
    if (!genres.length) {
      errorSlot.textContent = 'Pick at least one genre.';
      errorSlot.hidden = false;
      return;
    }

    const existing = id ? getMovie(id) : null;
    const index = listMovies().length;

    const result = saveMovie({
      id: id || '',
      title: $('movie-title').value,
      year: Number($('movie-year').value),
      minutes: Number($('movie-minutes').value),
      cert: $('movie-cert').value,
      genres,
      rating: Number($('movie-rating').value),
      votes: existing ? existing.votes : 0,
      popularity: existing ? existing.popularity : 55,
      added: existing ? existing.added : new Date().toISOString().slice(0, 10),
      featured: $('movie-featured').checked,
      director: $('movie-director').value,
      synopsis: $('movie-synopsis').value,
      cast: existing ? existing.cast : [],
      accent: existing ? existing.accent : ACCENTS[index % ACCENTS.length],
      motif: existing ? existing.motif : MOTIFS[index % MOTIFS.length]
    });

    if (!result.ok) {
      errorSlot.textContent = result.error;
      errorSlot.hidden = false;
      return;
    }

    showToast(result.created ? `Added ${result.movie.title}.` : `Saved ${result.movie.title}.`);
    resetMovieForm();
    paintAll();
  });
}

/* ------------------------------------------------------------ screenings -- */

const screeningForm = $('screening-form');

function fillMovieOptions() {
  const select = $('screening-movie');
  if (!select) return;
  const current = select.value;
  select.replaceChildren();
  listMovies()
    .slice()
    .sort((a, b) => a.title.localeCompare(b.title))
    .forEach(movie => {
      const option = el('option', movie.title);
      option.value = movie.id;
      select.append(option);
    });
  if (current) select.value = current;
}

function paintScreenings() {
  const rows = tbody('admin-screenings');
  if (!rows) return;
  rows.replaceChildren();

  listScreenings()
    .slice()
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`))
    .forEach(screening => {
      const movie = getMovie(screening.movieId);
      const venue = venueById(screening.venueId);
      const status = statusOf(screening, movie);
      const availability = availabilityFor(screening.id);

      const row = el('tr');
      const title = el('td');
      title.append(el('strong', movie ? movie.title : 'Deleted movie'));

      const actions = el('td', null, 'admin-row-actions');
      if (status !== 'cancelled' && status !== 'completed') {
        actions.append(
          actionButton('Cancel', 'admin-mini is-danger', () => {
            cancelScreening(screening.id);
            showToast('Screening cancelled. Existing tickets are kept for history.');
            paintAll();
          })
        );
      }
      actions.append(
        actionButton('Delete', 'admin-mini', () => {
          const result = deleteScreening(screening.id);
          if (!result.ok) {
            showToast(result.error);
            return;
          }
          showToast('Screening deleted.');
          paintAll();
        })
      );

      row.append(
        title,
        cell(formatDate(screening.date, 'day')),
        cell(timeLabel(screening.time)),
        cell(venue.name),
        cell(`${availability.booked}/${availability.total}`),
        cell(status),
        actions
      );
      rows.append(row);
    });
}

if (screeningForm) {
  fillMovieOptions();

  screeningForm.addEventListener('submit', event => {
    event.preventDefault();
    const errorSlot = $('screening-form-error');
    errorSlot.hidden = true;

    const result = saveScreening({
      movieId: $('screening-movie').value,
      date: $('screening-date').value,
      time: $('screening-time').value,
      venueId: $('screening-venue').value,
      price: Number($('screening-price').value)
    });

    if (!result.ok) {
      errorSlot.textContent = result.error;
      errorSlot.hidden = false;
      return;
    }

    showToast('Screening scheduled.');
    screeningForm.reset();
    $('screening-price').value = '25';
    fillMovieOptions();
    paintAll();
  });
}

/* -------------------------------------------------------------- bookings -- */

function paintBookings() {
  const rows = tbody('booking-rows');
  if (!rows) return;
  rows.replaceChildren();

  const query = bookingQuery.trim().toLowerCase();
  const bookings = listBookings()
    .filter(booking => (bookingScreening === 'all' ? true : booking.screeningId === bookingScreening))
    .filter(booking => {
      if (!query) return true;
      return [booking.id, booking.name, booking.email].join(' ').toLowerCase().includes(query);
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const count = $('booking-count');
  if (count) count.textContent = `${bookings.length} record${bookings.length === 1 ? '' : 's'}`;

  if (!bookings.length) {
    const row = el('tr');
    const empty = cell('No bookings match this view.');
    empty.colSpan = 7;
    row.append(empty);
    rows.append(row);
    return;
  }

  bookings.forEach(booking => {
    const screening = listScreenings().find(item => item.id === booking.screeningId);
    const movie = screening ? getMovie(screening.movieId) : null;
    const row = el('tr');

    const actions = el('td', null, 'admin-row-actions');
    if (booking.status === 'confirmed') {
      actions.append(
        actionButton(booking.checkedIn ? 'Checked in' : 'Check in', 'admin-mini', () => {
          const result = checkInBooking(booking.id);
          showToast(result.ok ? `${booking.id} checked in.` : result.error);
          paintAll();
        }),
        actionButton('Cancel', 'admin-mini is-danger', () => {
          const result = cancelBooking(booking.id, { allowAny: true });
          showToast(result.ok ? 'Booking cancelled.' : result.error);
          paintAll();
        })
      );
    } else {
      actions.append(el('span', 'Cancelled', 'admin-cell-note'));
    }

    row.append(
      cell(booking.id),
      cell(booking.name),
      cell(movie ? movie.title : '—'),
      cell(screening ? formatDate(screening.date, 'day') : '—'),
      cell(seatList(booking)),
      cell(booking.status),
      actions
    );
    rows.append(row);
  });
}

const bookingSearch = $('booking-search');
if (bookingSearch) {
  bookingSearch.addEventListener('input', () => {
    bookingQuery = bookingSearch.value;
    paintBookings();
  });
}

const bookingFilter = $('booking-screening');
if (bookingFilter) {
  listScreenings()
    .slice()
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`))
    .forEach(screening => {
      const movie = getMovie(screening.movieId);
      const option = el('option', `${movie ? movie.title : '—'} · ${formatDate(screening.date, 'day')}`);
      option.value = screening.id;
      bookingFilter.append(option);
    });

  bookingFilter.addEventListener('change', () => {
    bookingScreening = bookingFilter.value;
    paintBookings();
  });
}

/* ---------------------------------------------------------------- verify -- */

const verifyForm = $('verify-form');

if (verifyForm) {
  verifyForm.addEventListener('submit', event => {
    event.preventDefault();
    const slot = $('verify-result');
    const reference = $('verify-input').value;
    const booking = findBooking(reference);
    slot.replaceChildren();
    lastVerified = null;

    if (!booking) {
      slot.append(el('p', 'No booking matches that reference.', 'verify-bad'));
      return;
    }

    lastVerified = booking;
    const screening = listScreenings().find(item => item.id === booking.screeningId);
    const movie = screening ? getMovie(screening.movieId) : null;
    const venue = screening ? venueById(screening.venueId) : null;

    const card = el('div', null, 'verify-card');
    card.append(
      el('p', booking.status === 'confirmed' ? 'Valid ticket' : 'Cancelled ticket', booking.status === 'confirmed' ? 'verify-good' : 'verify-bad'),
      el('h3', movie ? movie.title : 'Campus screening'),
      el('p', `${screening ? formatDate(screening.date, 'long') : ''} · ${screening ? timeLabel(screening.time) : ''} · ${venue ? venue.name : ''}`),
      el('p', `${booking.name} · seats ${seatList(booking)}`),
      el('p', `GH₵ ${booking.seats.length * booking.price}${booking.email ? ` · ${booking.email}` : ''}`)
    );

    if (booking.status === 'confirmed' && !booking.checkedIn) {
      const button = el('button', 'Check in this ticket', 'primary-button');
      button.type = 'button';
      button.addEventListener('click', () => {
        const result = checkInBooking(booking.id);
        showToast(result.ok ? `${booking.id} checked in.` : result.error);
        paintAll();
        slot.replaceChildren(el('p', result.ok ? 'Checked in — this ticket is now used.' : result.error, result.ok ? 'verify-good' : 'verify-bad'));
      });
      card.append(button);
    } else if (booking.checkedIn) {
      card.append(el('p', 'Already checked in — duplicate entry blocked.', 'verify-bad'));
    }

    slot.append(card);
  });
}

/* ----------------------------------------------------------------- paint -- */

function paintAll() {
  paintOverview();
  paintMovies();
  paintScreenings();
  paintBookings();
  fillMovieOptions();
  const label = $('admin-user');
  if (label) label.textContent = user ? user.name : '';
}

function init() {
  bindTabs();
  paintAll();
  window.addEventListener('seatwise:change', paintAll);
}
