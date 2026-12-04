/**
 * SeatWise — the static data layer.
 *
 * Everything here is a plain array: venues, genres, movies and screenings.
 * These are the seed records; the admin dashboard writes edited copies to
 * localStorage (see db.js), and every page reads through db.js so it always
 * sees the same array.
 */

/* ------------------------------------------------------------- the club -- */

export const EVENT = Object.freeze({
  name: 'Campus Movie Night',
  club: 'Campus Film Club',
  dateShort: '20 Nov',
  dateLabel: 'Fri, 20 Nov 2026',
  dateLong: '20 November 2026',
  time: '6:30 PM',
  venue: 'Auditorium 900',
  doors: '6:00 PM'
});

export const CLUB = Object.freeze({
  name: 'SeatWise',
  suffix: 'Campus',
  tagline: 'Find your movie. Claim your seat.',
  email: 'filmclub@campus.edu.gh',
  phone: '+233 24 000 0900',
  room: 'Auditorium 900, north wing',
  instagram: 'https://instagram.com',
  x: 'https://x.com'
});

/* ---------------------------------------------------------------- seats -- */

export const LAYOUT = Object.freeze({ rows: 6, cols: 8, aisleAfter: 4 });
export const PRICE = 25;
export const MAX_SEATS = 6;
export const CURRENCY = 'GH₵';
export const TOTAL_SEATS = LAYOUT.rows * LAYOUT.cols;

/* Seat states, stored as numbers in the grid. */
export const AVAILABLE = 0;
export const SELECTED = 1;
export const BOOKED = 2;
export const SEAT_STATES = Object.freeze(['available', 'selected', 'booked']);

/* Seats sold before the demo opens (0-based flat indexes of the main hall). */
export const INITIAL_BOOKED = Object.freeze([2, 3, 12, 13, 24, 25, 38, 39]);

/**
 * Venues are records too, and each one carries its own room shape.
 * A venue's seats are a rows × cols two-dimensional array.
 */
export const VENUES = Object.freeze([
  {
    id: 'aud-900',
    name: 'Auditorium 900',
    note: 'Main campus, north wing',
    rows: 6,
    cols: 8,
    aisleAfter: 4,
    seeded: false
  },
  {
    id: 'lt-b',
    name: 'Lecture Theatre B',
    note: 'Science block, ground floor',
    rows: 5,
    cols: 6,
    aisleAfter: 3,
    seeded: false
  },
  {
    id: 'studio-22',
    name: 'Studio 22',
    note: 'Film club room, arts block',
    rows: 4,
    cols: 6,
    aisleAfter: 3,
    seeded: false
  }
]);

export const venueById = id => VENUES.find(venue => venue.id === id) || VENUES[0];

/* --------------------------------------------------------------- genres -- */

/** One-dimensional array of genres. Chips on the home and catalogue pages. */
export const GENRES = Object.freeze([
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Drama',
  'Family',
  'Horror',
  'Musical',
  'Romance',
  'Sci-Fi',
  'Thriller'
]);

export const CLASSIFICATIONS = Object.freeze(['G', 'PG', 'PG-13', 'R', 'NR']);

/* --------------------------------------------------------------- movies -- */

/**
 * Each movie is an object in the MOVIES array. `accent` and `motif` drive the
 * generated poster so the catalogue needs no image assets.
 */
export const MOVIES = Object.freeze([
  {
    id: 'dune-2',
    title: 'Dune: Part Two',
    tagline: 'Long live the fighters.',
    year: 2024,
    minutes: 166,
    cert: 'PG-13',
    genres: ['Sci-Fi', 'Adventure'],
    rating: 8.5,
    votes: 4820,
    popularity: 96,
    added: '2026-11-18',
    featured: true,
    director: 'Denis Villeneuve',
    cast: ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson'],
    synopsis:
      'Paul Atreides unites with the Fremen to take revenge on the conspirators who destroyed his family, while trying to prevent a terrible future only he can foresee.',
    accent: ['#c8874a', '#241308'],
    motif: 'sun',
    poster: 'assets/img/dune-2.jpeg'
  },
  {
    id: 'spiderverse',
    title: 'Across the Spider-Verse',
    tagline: 'It is how you wear the mask.',
    year: 2023,
    minutes: 140,
    cert: 'PG',
    genres: ['Animation', 'Action'],
    rating: 8.6,
    votes: 3960,
    popularity: 92,
    added: '2026-11-22',
    featured: false,
    director: 'Joaquim Dos Santos',
    cast: ['Shameik Moore', 'Hailee Steinfeld', 'Oscar Isaac'],
    synopsis:
      'Miles Morales is catapulted across the multiverse, where he meets a team of Spider-People and must decide what it really means to be a hero.',
    accent: ['#c8553d', '#160f2b'],
    motif: 'burst',
    poster: 'assets/img/spiderverse.jpg'
  },
  {
    id: 'interstellar',
    title: 'Interstellar',
    tagline: 'Mankind was born on Earth. It was never meant to die here.',
    year: 2014,
    minutes: 169,
    cert: 'PG-13',
    genres: ['Sci-Fi', 'Drama'],
    rating: 8.7,
    votes: 5310,
    popularity: 88,
    added: '2026-11-12',
    featured: false,
    director: 'Christopher Nolan',
    cast: ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain'],
    synopsis:
      'With Earth dying, a former pilot leads a mission through a wormhole to find a new home for humanity — and a way back to the daughter he left behind.',
    accent: ['#9db4cf', '#0a121c'],
    motif: 'orbit',
    poster: 'assets/img/interstellar.jpg'
  },
  {
    id: 'parasite',
    title: 'Parasite',
    tagline: 'Act like you own the place.',
    year: 2019,
    minutes: 132,
    cert: 'R',
    genres: ['Thriller', 'Drama'],
    rating: 8.5,
    votes: 4450,
    popularity: 81,
    added: '2026-11-08',
    featured: false,
    director: 'Bong Joon-ho',
    cast: ['Song Kang-ho', 'Lee Sun-kyun', 'Cho Yeo-jeong'],
    synopsis:
      'A poor family schemes their way into the lives of a wealthy household, until a hidden secret turns the arrangement upside down.',
    accent: ['#9bb089', '#131c15'],
    motif: 'grid',
    poster: 'assets/img/parasite.png'
  },
  {
    id: 'lion-king',
    title: 'The Lion King',
    tagline: 'Remember who you are.',
    year: 1994,
    minutes: 88,
    cert: 'G',
    genres: ['Animation', 'Family'],
    rating: 8.5,
    votes: 5020,
    popularity: 78,
    added: '2026-11-25',
    featured: false,
    director: 'Roger Allers',
    cast: ['Matthew Broderick', 'James Earl Jones', 'Jeremy Irons'],
    synopsis:
      'A young lion prince flees his kingdom after his father is killed, and must return to take back the throne from his uncle.',
    accent: ['#e2a84f', '#241605'],
    motif: 'sun',
    poster: 'assets/img/lion-king.jpg'
  },
  {
    id: 'eeaao',
    title: 'Everything Everywhere',
    tagline: 'The universe is so much bigger than you realise.',
    year: 2022,
    minutes: 139,
    cert: 'R',
    genres: ['Sci-Fi', 'Comedy'],
    rating: 7.9,
    votes: 2870,
    popularity: 74,
    added: '2026-11-29',
    featured: false,
    director: 'Daniel Kwan',
    cast: ['Michelle Yeoh', 'Ke Huy Quan', 'Stephanie Hsu'],
    synopsis:
      'A laundromat owner is swept into a multiverse-hopping adventure where only she can save existence — and her family.',
    accent: ['#d3719a', '#1d1428'],
    motif: 'rings',
    poster: 'assets/img/eeaao.jpg'
  },
  {
    id: 'black-panther',
    title: 'Black Panther',
    tagline: 'Long live the king.',
    year: 2018,
    minutes: 134,
    cert: 'PG-13',
    genres: ['Action', 'Adventure'],
    rating: 7.3,
    votes: 3610,
    popularity: 72,
    added: '2026-11-15',
    featured: false,
    director: 'Ryan Coogler',
    cast: ['Chadwick Boseman', 'Michael B. Jordan', 'Lupita Nyong’o'],
    synopsis:
      'After his father dies, the new king of Wakanda must defend his nation and its secret from a challenger with a claim of his own.',
    accent: ['#a583cd', '#120e1f'],
    motif: 'spire',
    poster: 'assets/img/black-panther.jpg'
  },
  {
    id: 'lalaland',
    title: 'La La Land',
    tagline: "Here's to the ones who dream.",
    year: 2016,
    minutes: 128,
    cert: 'PG-13',
    genres: ['Musical', 'Romance'],
    rating: 8.0,
    votes: 3190,
    popularity: 70,
    added: '2026-11-20',
    featured: false,
    director: 'Damien Chazelle',
    cast: ['Ryan Gosling', 'Emma Stone', 'John Legend'],
    synopsis:
      'A jazz pianist and an aspiring actress fall in love in Los Angeles while chasing the careers that keep pulling them apart.',
    accent: ['#7f9dd0', '#111a2b'],
    motif: 'wave',
    poster: 'assets/img/lalaland.png'
  },
  {
    id: 'get-out',
    title: 'Get Out',
    tagline: 'Just because you are invited, does not mean you are welcome.',
    year: 2017,
    minutes: 104,
    cert: 'R',
    genres: ['Thriller', 'Horror'],
    rating: 7.7,
    votes: 2640,
    popularity: 69,
    added: '2026-11-10',
    featured: false,
    director: 'Jordan Peele',
    cast: ['Daniel Kaluuya', 'Allison Williams', 'Bradley Whitford'],
    synopsis:
      'A weekend visit to his girlfriend’s family estate becomes a slow-burning nightmare for a young photographer who notices too much.',
    accent: ['#86a596', '#0e1814'],
    motif: 'eye',
    poster: 'assets/img/get-out.png'
  },
  {
    id: 'budapest',
    title: 'The Grand Budapest Hotel',
    tagline: 'A perfect trip, a perfect crime.',
    year: 2014,
    minutes: 99,
    cert: 'R',
    genres: ['Comedy', 'Drama'],
    rating: 8.1,
    votes: 2410,
    popularity: 66,
    added: '2026-11-05',
    featured: false,
    director: 'Wes Anderson',
    cast: ['Ralph Fiennes', 'Tony Revolori', 'Saoirse Ronan'],
    synopsis:
      'A legendary concierge and his lobby boy chase a stolen painting across a pastel republic on the eve of war.',
    accent: ['#d9a3aa', '#241618'],
    motif: 'arch',
    poster: 'assets/img/budapest.png'
  }
]);

/* ------------------------------------------------------------ screenings -- */

/**
 * One record per screening, so the same movie can play more than once.
 * `date` is YYYY-MM-DD and `time` is 24-hour HH:MM.
 */
export const SCREENINGS = Object.freeze([
  { id: 'sc-1204-1900', movieId: 'dune-2', date: '2026-12-04', time: '19:00', venueId: 'aud-900', price: PRICE },
  { id: 'sc-1205-1600', movieId: 'spiderverse', date: '2026-12-05', time: '16:00', venueId: 'aud-900', price: PRICE },
  { id: 'sc-1205-1930', movieId: 'parasite', date: '2026-12-05', time: '19:30', venueId: 'lt-b', price: PRICE },
  { id: 'sc-1206-1800', movieId: 'eeaao', date: '2026-12-06', time: '18:00', venueId: 'aud-900', price: PRICE },
  { id: 'sc-1211-1900', movieId: 'interstellar', date: '2026-12-11', time: '19:00', venueId: 'aud-900', price: PRICE },
  { id: 'sc-1212-1830', movieId: 'lalaland', date: '2026-12-12', time: '18:30', venueId: 'lt-b', price: PRICE },
  { id: 'sc-1212-2100', movieId: 'get-out', date: '2026-12-12', time: '21:00', venueId: 'studio-22', price: PRICE },
  { id: 'sc-1213-1700', movieId: 'budapest', date: '2026-12-13', time: '17:00', venueId: 'studio-22', price: PRICE },
  { id: 'sc-1213-1900', movieId: 'black-panther', date: '2026-12-13', time: '19:00', venueId: 'aud-900', price: PRICE },
  { id: 'sc-1218-1600', movieId: 'lion-king', date: '2026-12-18', time: '16:00', venueId: 'aud-900', price: PRICE },
  { id: 'sc-1219-1900', movieId: 'dune-2', date: '2026-12-19', time: '19:00', venueId: 'aud-900', price: PRICE },
  { id: 'sc-1220-2000', movieId: 'interstellar', date: '2026-12-20', time: '20:00', venueId: 'lt-b', price: PRICE },
  { id: 'sc-1127-1900', movieId: 'parasite', date: '2026-11-27', time: '19:00', venueId: 'aud-900', price: PRICE },
  { id: 'sc-1120-1830', movieId: 'eeaao', date: '2026-11-20', time: '18:30', venueId: 'aud-900', price: PRICE, cancelled: true }
]);

export const STATUS_LABELS = Object.freeze({
  upcoming: 'Upcoming',
  ongoing: 'On now',
  completed: 'Finished',
  cancelled: 'Cancelled'
});

/* --------------------------------------------------------------- dates --- */

export const to24 = time => {
  const [hours, minutes] = String(time).split(':').map(Number);
  return { hours: hours || 0, minutes: minutes || 0 };
};

export const screeningStart = screening =>
  new Date(`${screening.date}T${screening.time}:00`);

export const screeningEnd = (screening, movie) => {
  const start = screeningStart(screening);
  const minutes = movie ? movie.minutes : 120;
  return new Date(start.getTime() + minutes * 60000);
};

/** Derive the status from the clock, not from a hard-coded field. */
export function statusOf(screening, movie, now = new Date()) {
  if (screening.cancelled) return 'cancelled';
  if (!screening.date || !screening.time) return 'upcoming';
  const start = screeningStart(screening);
  if (Number.isNaN(start.getTime())) return 'upcoming';
  if (now < start) return 'upcoming';
  const end = screeningEnd(screening, movie);
  return now > end ? 'completed' : 'ongoing';
}

export const timeLabel = time => {
  const { hours, minutes } = to24(time);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
};

export function formatDate(date, style = 'short') {
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return date || '';
  const options =
    style === 'long'
      ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : style === 'day'
        ? { weekday: 'short', day: 'numeric', month: 'short' }
        : { day: 'numeric', month: 'short' };
  return parsed.toLocaleDateString('en-GB', options);
}

export const durationLabel = minutes => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
};

/* ---------------------------------------------------------- seat helpers -- */

export const seatLabel = (row, col) => `${String.fromCharCode(65 + row)}${col + 1}`;
export const cellToIndex = (row, col, cols = LAYOUT.cols) => row * cols + col;
export const indexToCell = (index, cols = LAYOUT.cols) => [
  Math.floor(index / cols),
  index % cols
];
export const isValidCell = (row, col, layout = LAYOUT) =>
  Number.isInteger(row) &&
  Number.isInteger(col) &&
  row >= 0 &&
  row < layout.rows &&
  col >= 0 &&
  col < layout.cols;
export const isValidIndex = (index, total = TOTAL_SEATS) =>
  Number.isInteger(index) && index >= 0 && index < total;
export const money = amount => `${CURRENCY} ${amount}`;

/** Stable lookup in the seed arrays (db.js handles admin-edited copies). */
export const seedMovie = id => MOVIES.find(movie => movie.id === id) || null;
export const seedScreening = id => SCREENINGS.find(item => item.id === id) || null;

export const STORAGE_KEY = 'seatwise.campus.v6';
export const MAX_RESERVATIONS = 60;
export const NAME_MAX = 60;
