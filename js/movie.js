/**
 * Movie detail page: poster, facts, screenings, favourite, reviews.
 *
 * The page reads its id from ?id= and refuses anything that is not a real
 * record, so a hand-edited URL shows a friendly empty state instead of a
 * broken layout.
 */

import { formatDate } from './data.js';
import {
  availabilityFor,
  currentUser,
  getMovie,
  isCampusEmail,
  listFavourites,
  listReviews,
  ratingSummary,
  saveReview,
  screeningsForMovie,
  toggleFavourite
} from './db.js';
import {
  createPoster,
  ratingBadge,
  screeningRow,
  starRow
} from './components.js';
import { el, showToast } from './ui.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const movie = getMovie(params.get('id') || '');

if (!movie) {
  $('movie-page').hidden = true;
  $('movie-missing').hidden = false;
} else {
  document.title = `${movie.title} · SeatWise Campus`;
  renderMovie();
}

function renderMovie() {
  const poster = $('movie-poster');
  if (poster) poster.append(createPoster(movie));

  $('movie-kicker').textContent = movie.genres.join(' · ');
  $('movie-title').textContent = movie.title;
  $('movie-tagline').textContent = movie.tagline;
  $('movie-synopsis').textContent = movie.synopsis;
  $('movie-meta').textContent = `${movie.year} · ${movie.minutes} min · ${movie.cert}`;
  $('movie-director').textContent = movie.director || 'Not listed';
  $('movie-cast').textContent = movie.cast.length ? movie.cast.join(', ') : 'Not listed';
  $('movie-rating').append(ratingBadge(movie));

  const genres = $('movie-genres');
  if (genres) {
    movie.genres.forEach(genre => {
      const link = el('a', genre, 'genre-tag');
      link.href = `movies.html?genre=${encodeURIComponent(genre)}`;
      genres.append(link);
    });
  }

  paintFavourite();
  paintScreenings();
  paintReviews();
}

/* ------------------------------------------------------------ favourite --- */

function paintFavourite() {
  const button = $('fav-button');
  if (!button) return;
  const user = currentUser();
  const saved = user ? listFavourites(user.id).includes(movie.id) : false;

  button.textContent = saved ? '♥ In your favourites' : '♡ Save to favourites';
  button.setAttribute('aria-pressed', String(saved));
  button.classList.toggle('is-on', saved);
}

const favButton = $('fav-button');
if (favButton) {
  favButton.addEventListener('click', () => {
    const user = currentUser();
    if (!user) {
      showToast('Sign in to keep a favourites list.');
      window.setTimeout(() => {
        window.location.href = 'account.html?mode=login';
      }, 900);
      return;
    }
    const result = toggleFavourite(user.id, movie.id);
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    showToast(result.added ? 'Saved to your favourites.' : 'Removed from your favourites.');
    paintFavourite();
  });
}

/* ------------------------------------------------------------ screenings --- */

function paintScreenings() {
  const list = $('movie-screenings-list');
  if (!list) return;
  const screenings = screeningsForMovie(movie.id);
  list.replaceChildren();

  const count = $('movie-screening-count');
  if (count) count.textContent = `${screenings.length} screening${screenings.length === 1 ? '' : 's'}`;

  if (!screenings.length) {
    list.append(el('p', 'No screenings scheduled for this film yet. Vote for it in the home poll.', 'rail-empty'));
    return;
  }

  screenings.forEach(screening => {
    list.append(screeningRow(screening, movie, availabilityFor(screening.id)));
  });
}

/* --------------------------------------------------------------- reviews --- */

function paintReviews() {
  const list = $('review-list');
  const summarySlot = $('movie-review-summary');
  const form = $('review-form');
  if (!list) return;

  const reviews = listReviews(movie.id);
  const summary = ratingSummary(movie.id);

  if (summarySlot) {
    summarySlot.replaceChildren();
    if (summary.count) {
      summarySlot.append(
        starRow(summary.average, `${summary.average} out of 5 from ${summary.count} students`),
        el('span', `${summary.average.toFixed(1)} / 5 · ${summary.count} review${summary.count === 1 ? '' : 's'}`, 'review-summary-note')
      );
    } else {
      summarySlot.append(el('p', 'No student reviews yet — be the first.', 'review-summary-note'));
    }
  }

  list.replaceChildren();
  if (!reviews.length) {
    list.append(el('p', 'Reviews appear here once students rate this film.', 'rail-empty'));
  }
  reviews.forEach(review => {
    const card = el('article', null, 'review-card');
    const head = el('div', null, 'review-head');
    head.append(el('strong', review.name), starRow(review.rating, `${review.rating} out of 5`));
    card.append(head);
    if (review.createdAt) {
      card.append(el('p', formatDate(review.createdAt.slice(0, 10), 'day'), 'review-date'));
    }
    if (review.text) card.append(el('p', review.text, 'review-text'));
    list.append(card);
  });

  const user = currentUser();
  if (form) {
    form.hidden = !user;
    const note = $('review-signin');
    if (note) note.hidden = Boolean(user);
  }
}

const reviewForm = $('review-form');
if (reviewForm) {
  reviewForm.addEventListener('submit', event => {
    event.preventDefault();
    const user = currentUser();
    if (!user) return;

    const rating = Number($('review-rating').value);
    const text = $('review-text').value;
    const result = saveReview({ userId: user.id, name: user.name, movieId: movie.id, rating, text });

    if (!result.ok) {
      showToast(result.error);
      return;
    }
    $('review-text').value = '';
    showToast('Review saved — thanks for the rating.');
    paintReviews();
  });
}

/* The campus email hint is purely informative on this page. */
const campusNote = $('campus-note');
if (campusNote) {
  const user = currentUser();
  campusNote.hidden = !user || !isCampusEmail(user.email);
}
