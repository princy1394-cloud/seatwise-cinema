/**
 * db.js — the application's data layer.
 *
 * There is no server in this build, so localStorage stands in for the
 * database. Every collection is a plain array of records behind the functions
 * below, so the rest of the app never touches storage keys directly and the
 * array operations (search, filter, sort, insert, remove, update, count,
 * min/max) are real application code rather than teaching examples.
 *
 * Collections
 *   movies[]      movie records (seeded, then edited by the admin dashboard)
 *   screenings[]  one record per screening, many per movie
 *   bookings[]    reservation records with [row, col] seat pairs
 *   users[]       student + admin accounts with PBKDF2 password hashes
 *   reviews[]     one rating/review per student per movie
 *   votes[]       student poll votes
 *   favourites[]  { userId, movieId } pairs
 *   session       the signed-in user for this browser
 */

import {
  AVAILABLE,
  BOOKED,
  CLASSIFICATIONS,
  GENRES,
  INITIAL_BOOKED,
  MAX_SEATS,
  MOVIES,
  SCREENINGS,
  cellToIndex,
  isValidCell,
  statusOf,
  STORAGE_KEY as BASE_KEY,
  venueById
} from './data.js';
import {
  BOOKING_ID_PATTERN,
  cleanEmail,
  cleanName,
  cleanText,
  isValidEmail,
  isValidRecordId,
  makeBookingId,
  makeRecordId,
  normalizeBooking,
  readJSON,
  writeJSON,
  removeKey,
  hashPassword,
  hashLooksValid,
  isStorageBlocked,
  slugify
} from './storage.js';

const KEYS = {
  movies: `${BASE_KEY}.movies`,
  screenings: `${BASE_KEY}.screenings`,
  bookings: `${BASE_KEY}.bookings`,
  users: `${BASE_KEY}.users`,
  reviews: `${BASE_KEY}.reviews`,
  votes: `${BASE_KEY}.votes`,
  favourites: `${BASE_KEY}.favourites`,
  session: `${BASE_KEY}.session`
};

export const SESSION_HOURS = 12;

/* ------------------------------------------------------- seeded accounts -- */

/**
 * The demo administrator. Password: Admin@2026 — hashed with PBKDF2-SHA256
 * (120 000 iterations) at build time, so no plain password ships in the repo.
 */
const SEED_USERS = [
  {
    id: 'usr-admin',
    name: 'Ama Mensah',
    email: 'admin@campus.edu.gh',
    studentId: 'STAFF-001',
    programme: 'Campus Film Club',
    role: 'admin',
    salt: '8QfkWlvbCsmwAlYz2sCzjA==',
    hash: 'AvGeAbV6l7i1PCFm1sxBXqM/VfA+1KvPqOvbOti+kx0=',
    createdAt: '2026-09-01T09:00:00.000Z'
  }
];

/* ---------------------------------------------------------------- events -- */

export function notify() {
  window.dispatchEvent(new CustomEvent('seatwise:change'));
}

/* ---------------------------------------------------------------- movies -- */

/** Guard against tampered or half-written movie records in storage. */
function normalizeMovie(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  if (!isValidRecordId(entry.id)) return null;

  const title = cleanText(entry.title, 90);
  if (!title) return null;

  const genres = Array.isArray(entry.genres)
    ? entry.genres.filter(genre => GENRES.includes(genre)).slice(0, 4)
    : [];
  const accent = Array.isArray(entry.accent) && entry.accent.length === 2
    ? entry.accent.filter(colour => typeof colour === 'string' && /^#[0-9a-f]{6}$/i.test(colour))
    : [];
  const cast = Array.isArray(entry.cast)
    ? entry.cast.filter(name => typeof name === 'string').map(name => cleanText(name, 60)).slice(0, 6)
    : [];

  return {
    id: entry.id,
    title,
    tagline: cleanText(entry.tagline, 120),
    year: Number.isInteger(entry.year) && entry.year > 1880 && entry.year < 2100 ? entry.year : 2024,
    minutes: Number.isInteger(entry.minutes) && entry.minutes >= 20 && entry.minutes <= 400 ? entry.minutes : 120,
    cert: CLASSIFICATIONS.includes(entry.cert) ? entry.cert : 'NR',
    genres: genres.length ? genres : ['Drama'],
    rating: Number.isFinite(entry.rating) ? Math.min(10, Math.max(0, Math.round(entry.rating * 10) / 10)) : 0,
    votes: Number.isInteger(entry.votes) && entry.votes >= 0 ? entry.votes : 0,
    popularity: Number.isInteger(entry.popularity) ? Math.min(100, Math.max(0, entry.popularity)) : 50,
    added: typeof entry.added === 'string' ? entry.added : '2026-12-01',
    featured: entry.featured === true,
    director: cleanText(entry.director, 80),
    cast,
    synopsis: cleanText(entry.synopsis, 700),
    accent: accent.length === 2 ? accent : ['#9bb089', '#16211b'],
    motif: typeof entry.motif === 'string' ? entry.motif : 'sun',
    // Only local poster files are accepted; anything else falls back to art.
    poster:
      typeof entry.poster === 'string' && /^assets\/img\/[a-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(entry.poster)
        ? entry.poster
        : ''
  };
}

function normalizeScreening(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  if (!isValidRecordId(entry.id)) return null;
  if (typeof entry.movieId !== 'string') return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date || '')) return null;
  if (!/^\d{2}:\d{2}$/.test(entry.time || '')) return null;

  return {
    id: entry.id,
    movieId: entry.movieId,
    date: entry.date,
    time: entry.time,
    venueId: typeof entry.venueId === 'string' ? entry.venueId : 'aud-900',
    price: Number.isFinite(entry.price) && entry.price >= 0 ? Math.round(entry.price) : 25,
    cancelled: entry.cancelled === true
  };
}

function seedCollection(key, seed) {
  const stored = readJSON(key, null);
  if (Array.isArray(stored) && stored.length) return stored;
  writeJSON(key, seed);
  return seed.map(entry => ({ ...entry }));
}

export function listMovies() {
  const raw = seedCollection(KEYS.movies, MOVIES);
  const movies = raw.map(normalizeMovie).filter(Boolean);
  return movies.length ? movies : MOVIES.map(movie => ({ ...movie }));
}

export const getMovie = id => listMovies().find(movie => movie.id === id) || null;

export function saveMovie(input) {
  const movies = listMovies();
  const existingIndex = movies.findIndex(movie => movie.id === input.id);
  const base = existingIndex === -1 ? {} : movies[existingIndex];

  const candidate = {
    ...base,
    ...input,
    id: input.id || slugify(input.title) || makeRecordId('movie')
  };
  if (!candidate.id) return { ok: false, error: 'A title is required.' };

  const clean = normalizeMovie(candidate);
  if (!clean) return { ok: false, error: 'Check the movie details and try again.' };

  const duplicate = movies.find(movie => movie.id === clean.id && movie.id !== (base.id || null));
  if (existingIndex === -1 && duplicate) {
    return { ok: false, error: 'A movie with that title already exists.' };
  }

  // Insert or update in place — both are array operations.
  if (existingIndex === -1) movies.push(clean);
  else movies[existingIndex] = clean;

  if (!writeJSON(KEYS.movies, movies)) return { ok: false, error: 'Could not save to this browser.' };
  notify();
  return { ok: true, movie: clean, created: existingIndex === -1 };
}

export function deleteMovie(id) {
  const screeningIds = listScreenings().filter(item => item.movieId === id).map(item => item.id);
  const hasBookings = listBookings().some(
    booking => booking.status === 'confirmed' && screeningIds.includes(booking.screeningId)
  );
  if (hasBookings) {
    return { ok: false, error: 'This movie has confirmed bookings — cancel them first.' };
  }

  const movies = listMovies().filter(movie => movie.id !== id);
  const screenings = listScreenings().filter(item => item.movieId !== id);
  writeJSON(KEYS.movies, movies);
  writeJSON(KEYS.screenings, screenings);
  notify();
  return { ok: true };
}

export function setFeatured(id) {
  const movies = listMovies().map(movie => ({
    ...movie,
    featured: movie.id === id
  }));
  writeJSON(KEYS.movies, movies);
  notify();
  return true;
}

/* ------------------------------------------------------- array operations -- */

/** Searching: case-insensitive title/director/cast match. */
export function searchMovies(query, movies = listMovies()) {
  const needle = cleanText(query, 60).toLowerCase();
  if (!needle) return movies.slice();
  return movies.filter(movie => {
    const haystack = [movie.title, movie.director, ...movie.cast, ...movie.genres]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
}

/** Filtering: keep only movies that carry the chosen genre. */
export function filterByGenre(genre, movies = listMovies()) {
  if (!genre || genre === 'All') return movies.slice();
  return movies.filter(movie => movie.genres.includes(genre));
}

/** Sorting: returns a new array so callers keep the originals intact. */
export function sortMovies(movies, by = 'popular') {
  const sorted = movies.slice();
  switch (by) {
    case 'rating':
      return sorted.sort((a, b) => b.rating - a.rating || b.votes - a.votes);
    case 'newest':
      return sorted.sort((a, b) => (a.added < b.added ? 1 : a.added > b.added ? -1 : 0));
    case 'title':
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case 'duration':
      return sorted.sort((a, b) => a.minutes - b.minutes);
    case 'popular':
    default:
      return sorted.sort((a, b) => b.popularity - a.popularity);
  }
}

/** Finding extremes with reduce — used by the stats cards. */
export function catalogueStats() {
  const movies = listMovies();
  if (!movies.length) return { count: 0, average: 0, longest: null, best: null, totalMinutes: 0 };

  const totalMinutes = movies.reduce((sum, movie) => sum + movie.minutes, 0);
  const average = movies.reduce((sum, movie) => sum + movie.rating, 0) / movies.length;
  const longest = movies.reduce((a, b) => (b.minutes > a.minutes ? b : a));
  const best = movies.reduce((a, b) => (b.rating > a.rating ? b : a));

  return {
    count: movies.length,
    average: Math.round(average * 10) / 10,
    longest,
    best,
    totalMinutes
  };
}

/* ------------------------------------------------------------ screenings -- */

export function listScreenings() {
  const raw = seedCollection(KEYS.screenings, SCREENINGS);
  const screenings = raw.map(normalizeScreening).filter(Boolean);
  return screenings.length ? screenings : SCREENINGS.map(item => ({ ...item }));
}

export const getScreening = id => listScreenings().find(item => item.id === id) || null;

export function screeningsForMovie(movieId) {
  return listScreenings()
    .filter(item => item.movieId === movieId)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
}

export function saveScreening(input) {
  const screenings = listScreenings();
  const index = screenings.findIndex(item => item.id === input.id);
  const clean = normalizeScreening({ ...input, id: input.id || makeRecordId('sc') });
  if (!clean) return { ok: false, error: 'Pick a movie, date and time.' };
  if (!getMovie(clean.movieId)) return { ok: false, error: 'That movie no longer exists.' };

  const clash = screenings.some(
    item =>
      item.id !== clean.id &&
      item.venueId === clean.venueId &&
      item.date === clean.date &&
      item.time === clean.time &&
      !item.cancelled
  );
  if (clash) return { ok: false, error: 'That venue already has a screening at that time.' };

  if (index === -1) screenings.push(clean);
  else screenings[index] = clean;

  if (!writeJSON(KEYS.screenings, screenings)) return { ok: false, error: 'Could not save to this browser.' };
  notify();
  return { ok: true, screening: clean };
}

export function cancelScreening(id) {
  const screenings = listScreenings().map(item =>
    item.id === id ? { ...item, cancelled: true } : item
  );
  writeJSON(KEYS.screenings, screenings);
  notify();
  return { ok: true };
}

export function deleteScreening(id) {
  const bookings = listBookings().filter(
    booking => booking.screeningId === id && booking.status === 'confirmed'
  );
  if (bookings.length) return { ok: false, error: 'Cancel the confirmed bookings first.' };
  writeJSON(KEYS.screenings, listScreenings().filter(item => item.id !== id));
  notify();
  return { ok: true };
}

/* --------------------------------------------------------------- seating -- */

/**
 * The booked seat indexes for one screening, as a flat array.
 *
 * The grid itself is rebuilt per screening: seed occupancy for the main hall
 * plus every confirmed booking's [row, col] pair, flattened.
 */
export function bookedIndexesFor(screeningId) {
  const screening = getScreening(screeningId);
  const venue = screening ? venueById(screening.venueId) : venueById('aud-900');
  const indexes = venue.seeded ? [...INITIAL_BOOKED] : [];

  listBookings()
    .filter(booking => booking.screeningId === screeningId && booking.status === 'confirmed')
    .forEach(booking => {
      booking.seats.forEach(([row, col]) => {
        if (isValidCell(row, col, venue)) indexes.push(cellToIndex(row, col, venue.cols));
      });
    });

  return indexes;
}

/** A fresh rows × cols state grid for one screening. */
export function seatGridFor(screeningId) {
  const screening = getScreening(screeningId);
  const venue = screening ? venueById(screening.venueId) : venueById('aud-900');
  const grid = Array.from({ length: venue.rows }, () => new Array(venue.cols).fill(AVAILABLE));
  bookedIndexesFor(screeningId).forEach(index => {
    const row = Math.floor(index / venue.cols);
    const col = index % venue.cols;
    if (grid[row] && grid[row][col] !== undefined) grid[row][col] = BOOKED;
  });
  return grid;
}

export function availabilityFor(screeningId) {
  const screening = getScreening(screeningId);
  const venue = screening ? venueById(screening.venueId) : venueById('aud-900');
  const total = venue.rows * venue.cols;
  const booked = bookedIndexesFor(screeningId).length;
  return { total, booked, available: Math.max(0, total - booked), venue, soldOut: booked >= total };
}

/* -------------------------------------------------------------- bookings -- */

export function listBookings() {
  const raw = readJSON(KEYS.bookings, []);
  if (!Array.isArray(raw)) return [];

  const records = [];
  const ids = [];
  raw.forEach(entry => {
    const screening = entry && typeof entry.screeningId === 'string' ? getScreening(entry.screeningId) : null;
    const venue = screening ? venueById(screening.venueId) : null;
    const record = normalizeBooking(entry, venue || { rows: 20, cols: 20 });
    if (!record || ids.includes(record.id)) return;
    ids.push(record.id);
    records.push(record);
  });
  return records;
}

export function bookingsForScreening(screeningId) {
  return listBookings().filter(booking => booking.screeningId === screeningId);
}

export function bookingsForUser(userId) {
  if (!userId) return [];
  return listBookings().filter(booking => booking.userId === userId);
}

export function findBooking(reference) {
  const needle = cleanText(reference, 20).toUpperCase();
  if (!BOOKING_ID_PATTERN.test(needle)) return null;
  return listBookings().find(booking => booking.id === needle) || null;
}

/**
 * Create a reservation. Availability is re-read from storage inside the same
 * call so two tabs cannot claim the same seat — the closest thing to a
 * server-side check that a storage-only build can do.
 */
export function createBooking({ screeningId, seats, name, email = '', userId = '' }) {
  if (!userId) return { ok: false, reason: 'auth' };
  const screening = getScreening(screeningId);
  if (!screening) return { ok: false, reason: 'missing-screening' };

  const movie = getMovie(screening.movieId);
  const status = statusOf(screening, movie);
  if (status !== 'upcoming') return { ok: false, reason: `screening-${status}` };

  const venue = venueById(screening.venueId);
  const cleanSeats = [];
  if (!Array.isArray(seats) || seats.length < 1 || seats.length > MAX_SEATS) {
    return { ok: false, reason: 'seats' };
  }
  for (const seat of seats) {
    if (!Array.isArray(seat) || !isValidCell(seat[0], seat[1], venue)) return { ok: false, reason: 'seats' };
    if (!cleanSeats.some(([row, col]) => row === seat[0] && col === seat[1])) {
      cleanSeats.push([seat[0], seat[1]]);
    }
  }

  const cleanGuestName = cleanName(name);
  if (!cleanGuestName) return { ok: false, reason: 'name' };
  const cleanGuestEmail = isValidEmail(email) ? cleanEmail(email) : '';

  // Re-read the live occupancy: the seat map on screen is not trusted.
  const occupied = bookedIndexesFor(screeningId);
  const clash = cleanSeats.some(([row, col]) => occupied.includes(cellToIndex(row, col, venue.cols)));
  if (clash) return { ok: false, reason: 'taken' };

  const booking = {
    id: makeBookingId(),
    screeningId,
    movieId: screening.movieId,
    name: cleanGuestName,
    email: cleanGuestEmail,
    seats: cleanSeats,
    price: screening.price,
    userId: typeof userId === 'string' ? userId : '',
    status: 'confirmed',
    checkedIn: false,
    createdAt: new Date().toISOString()
  };

  const bookings = listBookings();
  bookings.push(booking); // insertion
  if (!writeJSON(KEYS.bookings, bookings)) return { ok: false, reason: 'storage' };

  notify();
  return { ok: true, booking };
}

/**
 * Cancel a booking. The record is kept and marked cancelled so booking history
 * stays intact; its seats stop counting as occupied.
 */
export function cancelBooking(id, { allowAny = false } = {}) {
  const user = currentUser();
  const bookings = listBookings();
  const target = bookings.find(booking => booking.id === id);
  if (!target) return { ok: false, error: 'Booking not found.' };
  if (target.status === 'cancelled') return { ok: false, error: 'That booking is already cancelled.' };
  if (target.checkedIn) return { ok: false, error: 'This ticket has already been checked in.' };
  if (!allowAny && target.userId && (!user || (user.id !== target.userId && user.role !== 'admin'))) {
    return { ok: false, error: 'That booking belongs to another student.' };
  }

  const updated = bookings.map(booking =>
    booking.id === id ? { ...booking, status: 'cancelled', cancelledAt: new Date().toISOString() } : booking
  );

  if (!writeJSON(KEYS.bookings, updated)) return { ok: false, error: 'Could not save to this browser.' };
  notify();
  return { ok: true };
}

export function checkInBooking(reference) {
  const booking = findBooking(reference);
  if (!booking) return { ok: false, error: 'No booking matches that reference.' };
  if (booking.status === 'cancelled') return { ok: false, error: 'This booking was cancelled.' };
  if (booking.checkedIn) return { ok: false, error: 'Already checked in — duplicate scan blocked.', booking };

  const updated = listBookings().map(item =>
    item.id === booking.id ? { ...item, checkedIn: true, checkedInAt: new Date().toISOString() } : item
  );
  writeJSON(KEYS.bookings, updated);
  notify();
  return { ok: true, booking: { ...booking, checkedIn: true } };
}

/* ------------------------------------------------------------------ users -- */

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    studentId: user.studentId,
    programme: user.programme,
    role: user.role === 'admin' ? 'admin' : 'student',
    createdAt: user.createdAt
  };
}

export function listUsers() {
  const raw = readJSON(KEYS.users, null);
  const users = Array.isArray(raw) ? raw.filter(user => user && hashLooksValid(user)) : [];
  if (!users.length) {
    writeJSON(KEYS.users, SEED_USERS);
    return SEED_USERS.map(sanitizeUser);
  }
  return users.map(sanitizeUser);
}

function rawUsers() {
  const raw = readJSON(KEYS.users, null);
  if (Array.isArray(raw) && raw.length) return raw.filter(user => user && hashLooksValid(user));
  writeJSON(KEYS.users, SEED_USERS);
  return SEED_USERS.slice();
}

export const findUserByEmail = email =>
  rawUsers().find(user => user.email === cleanEmail(email)) || null;

export function currentUser() {
  const session = readJSON(KEYS.session, null);
  if (!session || typeof session.userId !== 'string') return null;
  if (Number(session.expiresAt) < Date.now()) {
    removeKey(KEYS.session);
    return null;
  }
  const user = rawUsers().find(item => item.id === session.userId);
  return sanitizeUser(user);
}

function startSession(userId) {
  const session = { userId, startedAt: Date.now(), expiresAt: Date.now() + SESSION_HOURS * 3600 * 1000 };
  writeJSON(KEYS.session, session);
  notify();
  return sanitizeUser(rawUsers().find(user => user.id === userId));
}

export function isCampusEmail(email) {
  return /@([a-z0-9-]+\.)*(edu|ac)\.[a-z]{2,}$/i.test(cleanEmail(email));
}

export const PASSWORD_RULE = 'At least 8 characters, with one letter and one number.';
export const passwordIsStrong = password =>
  typeof password === 'string' && password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

export async function register({ name, email, password, studentId, programme }) {
  const cleanUserName = cleanName(name);
  const cleanMail = cleanEmail(email);

  if (cleanUserName.length < 2) return { ok: false, error: 'Enter your full name.' };
  if (!isValidEmail(cleanMail)) return { ok: false, error: 'Enter a valid email address.' };
  if (!passwordIsStrong(password)) return { ok: false, error: `Weak password. ${PASSWORD_RULE}` };
  if (findUserByEmail(cleanMail)) return { ok: false, error: 'An account with that email already exists.' };

  let salt, hash;
  try {
    ({ salt, hash } = await hashPassword(password));
  } catch (error) {
    return { ok: false, error: 'Could not secure your password in this browser.' };
  }
  const users = rawUsers();
  users.push({
    id: makeRecordId('usr'),
    name: cleanUserName,
    email: cleanMail,
    studentId: cleanText(studentId, 20),
    programme: cleanText(programme, 60),
    role: 'student',
    salt,
    hash,
    createdAt: new Date().toISOString()
  });

  if (!writeJSON(KEYS.users, users)) return { ok: false, error: 'Could not save your account.' };
  const user = users[users.length - 1];
  startSession(user.id);
  return { ok: true, user: sanitizeUser(user) };
}

export async function login(email, password) {
  const user = findUserByEmail(email);
  // Compare a dummy hash for unknown emails so timing does not reveal accounts.
  if (!user) {
    await hashPassword(String(password || 'x'), 'AAAAAAAAAAAAAAAAAAAAAA==');
    return { ok: false, error: 'Email or password is incorrect.' };
  }
  if (typeof password !== 'string' || password.length === 0) {
    return { ok: false, error: 'Enter your password.' };
  }

  let hash;
  try {
    ({ hash } = await hashPassword(password, user.salt));
  } catch (error) {
    return { ok: false, error: 'Could not verify your password in this browser.' };
  }
  if (hash !== user.hash) return { ok: false, error: 'Email or password is incorrect.' };

  startSession(user.id);
  return { ok: true, user: sanitizeUser(user) };
}

export function logout() {
  removeKey(KEYS.session);
  notify();
}

export const isAdmin = () => {
  const user = currentUser();
  return Boolean(user && user.role === 'admin');
};

/* -------------------------------------------------------------- feedback -- */

export function listFavourites(userId) {
  const raw = readJSON(KEYS.favourites, []);
  if (!Array.isArray(raw) || !userId) return [];
  return raw.filter(entry => entry && entry.userId === userId).map(entry => entry.movieId);
}

export function toggleFavourite(userId, movieId) {
  if (!userId) return { ok: false, error: 'Sign in to save favourites.' };
  const all = readJSON(KEYS.favourites, []);
  const existing = all.find(entry => entry.userId === userId && entry.movieId === movieId);
  const next = existing
    ? all.filter(entry => !(entry.userId === userId && entry.movieId === movieId)) // remove
    : all.concat([{ userId, movieId }]); // append
  writeJSON(KEYS.favourites, next);
  notify();
  return { ok: true, added: !existing };
}

export function listReviews(movieId) {
  const raw = readJSON(KEYS.reviews, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(entry => entry && entry.movieId === movieId)
    .map(entry => ({
      id: typeof entry.id === 'string' ? entry.id : '',
      movieId: entry.movieId,
      userId: typeof entry.userId === 'string' ? entry.userId : '',
      name: cleanName(entry.name) || 'Student',
      rating: Math.min(5, Math.max(1, Math.round(Number(entry.rating) || 0))),
      text: cleanText(entry.text, 400),
      createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : ''
    }))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function ratingSummary(movieId) {
  const reviews = listReviews(movieId);
  if (!reviews.length) return { count: 0, average: 0 };
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  return { count: reviews.length, average: Math.round((total / reviews.length) * 10) / 10 };
}

/** Adding or updating a student's review — an in-place array update. */
export function saveReview({ userId, name, movieId, rating, text }) {
  const user = currentUser();
  if (!user || user.id !== userId) return { ok: false, error: 'Sign in to review a movie.' };

  const value = Math.round(Number(rating));
  if (!(value >= 1 && value <= 5)) return { ok: false, error: 'Choose a rating from 1 to 5.' };

  const raw = readJSON(KEYS.reviews, []);
  const all = Array.isArray(raw) ? raw : [];
  const index = all.findIndex(entry => entry.userId === userId && entry.movieId === movieId);
  const record = {
    id: index === -1 ? makeRecordId('rev') : all[index].id,
    movieId,
    userId,
    name: user.name,
    rating: value,
    text: cleanText(text, 400),
    createdAt: new Date().toISOString()
  };

  if (index === -1) all.push(record);
  else all[index] = record;

  if (!writeJSON(KEYS.reviews, all)) return { ok: false, error: 'Could not save your review.' };
  notify();
  return { ok: true, review: record };
}

export function voteCounts() {
  const raw = readJSON(KEYS.votes, []);
  if (!Array.isArray(raw)) return [];
  const tally = [];
  raw.forEach(entry => {
    if (!entry || typeof entry.movieId !== 'string') return;
    const row = tally.find(item => item.movieId === entry.movieId);
    if (row) row.votes += 1;
    else tally.push({ movieId: entry.movieId, votes: 1 });
  });
  return tally.sort((a, b) => b.votes - a.votes);
}

export function myVote(userId) {
  const raw = readJSON(KEYS.votes, []);
  if (!Array.isArray(raw) || !userId) return null;
  const entry = raw.find(item => item && item.userId === userId);
  return entry ? entry.movieId : null;
}

/** One vote per student: voting again replaces the previous choice. */
export function castVote(userId, movieId) {
  if (!userId) return { ok: false, error: 'Sign in to vote in the poll.' };
  if (!getMovie(movieId)) return { ok: false, error: 'That movie is no longer listed.' };

  const raw = readJSON(KEYS.votes, []);
  const all = Array.isArray(raw) ? raw : [];
  const index = all.findIndex(entry => entry && entry.userId === userId);
  const record = { userId, movieId, createdAt: new Date().toISOString() };

  if (index === -1) all.push(record);
  else all[index] = record;

  writeJSON(KEYS.votes, all);
  notify();
  return { ok: true };
}

/* ------------------------------------------------------------------ stats -- */

export function dashboardStats() {
  const movies = listMovies();
  const screenings = listScreenings();
  const bookings = listBookings();
  const users = listUsers();

  const confirmed = bookings.filter(booking => booking.status === 'confirmed');
  const seatCount = confirmed.reduce((sum, booking) => sum + booking.seats.length, 0);

  // Occupancy across every screening, counted screening by screening.
  let capacity = 0;
  let occupied = 0;
  screenings.forEach(screening => {
    const availability = availabilityFor(screening.id);
    capacity += availability.total;
    occupied += Math.min(availability.total, availability.booked);
  });

  return {
    students: users.filter(user => user.role === 'student').length,
    admins: users.filter(user => user.role === 'admin').length,
    movies: movies.length,
    screenings: screenings.length,
    bookings: confirmed.length,
    cancelled: bookings.length - confirmed.length,
    seatsBooked: seatCount,
    capacity,
    occupied,
    available: Math.max(0, capacity - occupied),
    revenue: confirmed.reduce((sum, booking) => sum + booking.price * booking.seats.length, 0),
    checkedIn: confirmed.filter(booking => booking.checkedIn).length,
    recent: confirmed
      .slice()
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, 6)
  };
}

export const db = Object.freeze({
  storageAvailable: () => !isStorageBlocked(),
  keys: KEYS
});
