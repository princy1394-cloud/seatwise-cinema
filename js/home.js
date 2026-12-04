/**
 * Home page: featured banner, countdown, curated rails, categories and the
 * student poll. Every rail is produced by array operations over the catalogue
 * (filter → sort → slice), not by hard-coded markup.
 */

import {
  GENRES,
  formatDate,
  money,
  statusOf,
  timeLabel,
  venueById
} from './data.js';
import {
  availabilityFor,
  castVote,
  currentUser,
  listBookings,
  listMovies,
  listScreenings,
  myVote,
  screeningsForMovie,
  voteCounts
} from './db.js';
import { createPoster, movieCard, mountCountdown, nextUpcomingScreening } from './components.js';
import { el, showToast } from './ui.js';

const $ = id => document.getElementById(id);

const movies = listMovies();
const screenings = listScreenings();
const now = new Date();

const nextScreening = nextUpcomingScreening(screenings);

/* ------------------------------------------------------------- the hero --- */

const featured = movies.find(movie => movie.featured) || movies[0];
const heroPoster = $('hero-poster');

if (featured && heroPoster) {
  heroPoster.append(createPoster(featured));
  const title = $('hero-title');
  if (title) title.textContent = featured.title;
  const tagline = $('hero-tagline');
  if (tagline) tagline.textContent = featured.tagline;
  const synopsis = $('hero-synopsis');
  if (synopsis) synopsis.textContent = featured.synopsis;
  const meta = $('hero-meta');
  if (meta) {
    meta.textContent = `${featured.year} · ${featured.genres.join(' · ')} · ${featured.cert} · ★ ${featured.rating.toFixed(1)}`;
  }

  const details = $('hero-details');
  if (details) details.href = `movie.html?id=${encodeURIComponent(featured.id)}`;

  const book = $('hero-book');
  if (book) {
    const featuredNext = nextUpcomingScreening(screeningsForMovie(featured.id));
    book.href = featuredNext
      ? `booking.html?screening=${encodeURIComponent(featuredNext.id)}`
      : `movie.html?id=${encodeURIComponent(featured.id)}`;
    book.firstChild.textContent = featuredNext ? 'Reserve a seat ' : 'See screenings ';
  }
}

/* ------------------------------------------------------------ countdown --- */

const countdown = $('countdown');
if (countdown) {
  if (nextScreening) {
    const screening = nextScreening;
    const movie = movies.find(item => item.id === screening.movieId);
    const target = new Date(`${screening.date}T${screening.time}:00`);
    mountCountdown(
      countdown,
      target,
      `Next: ${movie ? movie.title : 'Campus screening'} · ${formatDate(screening.date, 'day')} · ${timeLabel(screening.time)}`
    );
  } else {
    countdown.append(el('p', 'No screenings scheduled yet — check back soon.', 'countdown-label'));
  }
}

/* --------------------------------------------------------- at a glance --- */

if (nextScreening) {
  const movie = movies.find(item => item.id === nextScreening.movieId);
  const venue = venueById(nextScreening.venueId);
  const availability = availabilityFor(nextScreening.id);

  const when = $('glance-when');
  if (when) when.textContent = `${formatDate(nextScreening.date, 'day')} · ${timeLabel(nextScreening.time)}`;
  const where = $('glance-where');
  if (where) where.textContent = venue.name;
  const price = $('glance-price');
  if (price) price.textContent = money(nextScreening.price);
  const priceCard = $('glance-price-card');
  if (priceCard) priceCard.textContent = money(nextScreening.price);
  const heroWhen = $('hero-when');
  if (heroWhen) {
    heroWhen.textContent = `${formatDate(nextScreening.date, 'day')} · ${timeLabel(nextScreening.time)}`;
  }
  const available = $('home-available');
  if (available) available.textContent = String(availability.available);
  const total = $('home-total');
  if (total) total.textContent = String(availability.total);
  const film = $('glance-film');
  if (film) film.textContent = movie ? movie.title : 'To be announced';
}

/* --------------------------------------------------------------- rails --- */

const firstUpcoming = movie => {
  const list = screeningsForMovie(movie.id);
  return list.find(screening => statusOf(screening, movie) === 'upcoming') || null;
};

const withinDays = (screening, days) => {
  if (!screening) return false;
  const start = new Date(`${screening.date}T${screening.time}:00`);
  return start - now <= days * 86400000;
};

// Now showing: any screening in the next ten days, soonest first.
const nowShowing = movies
  .filter(movie => withinDays(firstUpcoming(movie), 10))
  .sort((a, b) => {
    const aStart = new Date(`${firstUpcoming(a).date}T${firstUpcoming(a).time}`);
    const bStart = new Date(`${firstUpcoming(b).date}T${firstUpcoming(b).time}`);
    return aStart - bStart;
  });

// Coming soon: screenings further out, or nothing scheduled yet.
const comingSoon = movies
  .filter(movie => {
    const next = firstUpcoming(movie);
    return !next || !withinDays(next, 10);
  })
  .sort((a, b) => {
    const aNext = firstUpcoming(a);
    const bNext = firstUpcoming(b);
    if (!aNext) return 1;
    if (!bNext) return -1;
    return `${aNext.date}${aNext.time}`.localeCompare(`${bNext.date}${bNext.time}`);
  });

const recentlyAdded = movies
  .slice()
  .sort((a, b) => (a.added < b.added ? 1 : a.added > b.added ? -1 : 0))
  .slice(0, 4);

const popular = movies
  .slice()
  .sort((a, b) => b.popularity - a.popularity)
  .slice(0, 4);

function fillRail(id, list, emptyText) {
  const container = $(id);
  if (!container) return;
  container.replaceChildren();
  if (!list.length) {
    container.append(el('p', emptyText, 'rail-empty'));
    return;
  }
  list.forEach(movie => container.append(movieCard(movie)));
}

fillRail('now-showing', nowShowing.slice(0, 4), 'Nothing on this week — check coming soon.');
fillRail('coming-soon', comingSoon.slice(0, 4), 'Everything scheduled is already showing.');
fillRail('recently-added', recentlyAdded, 'The catalogue is empty.');
fillRail('popular', popular, 'No movies yet.');

/* ---------------------------------------------------------- categories --- */

const categoryList = $('category-list');
if (categoryList) {
  const counts = GENRES.map(genre => ({
    genre,
    count: movies.filter(movie => movie.genres.includes(genre)).length
  })).filter(entry => entry.count > 0);

  counts
    .sort((a, b) => b.count - a.count)
    .forEach(({ genre, count }) => {
      const link = el('a', null, 'category-chip');
      link.href = `movies.html?genre=${encodeURIComponent(genre)}`;
      link.append(el('span', genre), el('strong', String(count)));
      categoryList.append(link);
    });
}

/* ---------------------------------------------------------------- poll --- */

const pollList = $('poll-list');

function renderPoll() {
  if (!pollList) return;
  // Rebuild the list from stored votes — a full re-traversal.
  pollList.replaceChildren();
  const user = currentUser();
  const tallies = voteCounts();
  const chosen = myVote(user ? user.id : null);
  const candidates = movies
    .slice()
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 6)
    .map(movie => {
      const row = tallies.find(entry => entry.movieId === movie.id);
      return { movie, votes: row ? row.votes : 0 };
    })
    .sort((a, b) => b.votes - a.votes);
  const maxVotes = Math.max(1, ...candidates.map(entry => entry.votes));

  candidates.forEach(({ movie, votes }) => {
    const row = el('div', null, `poll-row${chosen === movie.id ? ' is-chosen' : ''}`);
    const head = el('div', null, 'poll-head');
    head.append(el('span', movie.title, 'poll-title'), el('span', String(votes), 'poll-count'));
    const track = el('div', null, 'poll-track');
    const bar = el('span', null, 'poll-bar');
    bar.style.width = `${Math.max(3, (votes / maxVotes) * 100)}%`;
    track.append(bar);

    const button = el('button', chosen === movie.id ? 'Voted' : 'Vote', 'poll-button');
    button.type = 'button';
    button.disabled = chosen === movie.id;
    button.addEventListener('click', () => {
      const active = currentUser();
      const result = castVote(active ? active.id : null, movie.id);
      if (!result.ok) {
        showToast(result.error);
        return;
      }
      showToast(`Your vote for ${movie.title} is in.`);
      renderPoll();
    });

    const footer = el('div', null, 'poll-footer');
    footer.append(button);
    row.append(head, track, footer);
    pollList.append(row);
  });
}

if (pollList) renderPoll();

/* ------------------------------------------------------------ live note --- */

const bookingCount = $('home-bookings');
if (bookingCount) {
  const user = currentUser();
  const confirmed = listBookings().filter(booking => booking.status === 'confirmed');
  const mine = user ? confirmed.filter(booking => !booking.userId || booking.userId === user.id) : confirmed;
  bookingCount.textContent = String(mine.length);
}

/* ---------------------------------------------------------------- loader -- */

const loader = $('loader');
if (loader && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  loader.hidden = false;
  window.setTimeout(() => {
    loader.hidden = true;
  }, 1500);
}
