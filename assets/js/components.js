/**
 * components.js — reusable DOM pieces shared by the pages.
 *
 * Posters use the real artwork in assets/img when a movie record has a
 * `poster` path. Films without one (admin-added titles) fall back to artwork
 * generated from `accent` and `motif`, so the catalogue never shows a gap.
 * All text still goes through textContent.
 */

import {
  durationLabel,
  formatDate,
  screeningStart,
  statusOf,
  timeLabel,
  venueById
} from './data.js';
import { el } from './ui.js';

const NS = 'http://www.w3.org/2000/svg';

const shape = (name, attributes) => {
  const node = document.createElementNS(NS, name);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
  return node;
};

/** Static, generated artwork for one poster motif. */
function posterArt(movie) {
  const svg = shape('svg', { viewBox: '0 0 200 300', class: 'poster-art', 'aria-hidden': 'true' });
  const motif = movie.motif || 'sun';

  if (motif === 'sun') {
    svg.append(
      shape('circle', { cx: 100, cy: 118, r: 56, fill: 'currentColor', opacity: 0.85 }),
      shape('path', { d: 'M0 190h200M0 206h200M0 224h200', stroke: 'currentColor', 'stroke-width': 1, opacity: 0.35 })
    );
  } else if (motif === 'rings') {
    [24, 46, 68, 90].forEach((r, index) => {
      svg.append(
        shape('circle', {
          cx: 100,
          cy: 140,
          r,
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': 1.6,
          opacity: 0.8 - index * 0.14
        })
      );
    });
  } else if (motif === 'grid') {
    for (let i = 1; i < 6; i += 1) {
      svg.append(shape('path', { d: `M${i * 34} 0v300`, stroke: 'currentColor', 'stroke-width': 1, opacity: 0.32 }));
    }
    for (let i = 1; i < 8; i += 1) {
      svg.append(shape('path', { d: `M0 ${i * 36}h200`, stroke: 'currentColor', 'stroke-width': 1, opacity: 0.22 }));
    }
  } else if (motif === 'burst') {
    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2;
      svg.append(
        shape('path', {
          d: `M100 150 L${100 + Math.cos(angle) * 170} ${150 + Math.sin(angle) * 170}`,
          stroke: 'currentColor',
          'stroke-width': i % 3 === 0 ? 3 : 1,
          opacity: 0.6
        })
      );
    }
    svg.append(shape('circle', { cx: 100, cy: 150, r: 34, fill: 'currentColor', opacity: 0.9 }));
  } else if (motif === 'eye') {
    svg.append(
      shape('path', { d: 'M20 150q80-70 160 0q-80 70-160 0Z', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, opacity: 0.8 }),
      shape('circle', { cx: 100, cy: 150, r: 30, fill: 'currentColor', opacity: 0.8 }),
      shape('circle', { cx: 100, cy: 150, r: 11, fill: '#0d1412' })
    );
  } else if (motif === 'orbit') {
    svg.append(
      shape('circle', { cx: 100, cy: 145, r: 30, fill: 'currentColor', opacity: 0.9 }),
      shape('ellipse', { cx: 100, cy: 145, rx: 88, ry: 34, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, opacity: 0.7, transform: 'rotate(-18 100 145)' }),
      shape('ellipse', { cx: 100, cy: 145, rx: 62, ry: 26, fill: 'none', stroke: 'currentColor', 'stroke-width': 1, opacity: 0.45, transform: 'rotate(22 100 145)' })
    );
  } else if (motif === 'spire') {
    svg.append(
      shape('path', { d: 'M100 30 150 270H50Z', fill: 'currentColor', opacity: 0.28 }),
      shape('path', { d: 'M100 30 126 270H74Z', fill: 'currentColor', opacity: 0.7 }),
      shape('path', { d: 'M20 270h160', stroke: 'currentColor', 'stroke-width': 2, opacity: 0.6 })
    );
  } else if (motif === 'wave') {
    [0, 1, 2, 3].forEach(index => {
      const y = 120 + index * 34;
      svg.append(
        shape('path', {
          d: `M-10 ${y}q55-40 100 0t110 0`,
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': 2.4,
          opacity: 0.75 - index * 0.13
        })
      );
    });
  } else {
    svg.append(
      shape('path', { d: 'M40 270V150a60 60 0 0 1 120 0v120', fill: 'none', stroke: 'currentColor', 'stroke-width': 10, opacity: 0.7 }),
      shape('path', { d: 'M70 270V156a30 30 0 0 1 60 0v114', fill: 'none', stroke: 'currentColor', 'stroke-width': 4, opacity: 0.4 })
    );
  }

  return svg;
}

export function createPoster(movie, { compact = false } = {}) {
  const poster = el('div', null, `poster${compact ? ' is-compact' : ''}`);

  // Real artwork when the record has a local poster; generated art otherwise
  // (admin-added films, or a poster that failed to download).
  if (movie.poster) {
    poster.classList.add('is-photo');
    const image = document.createElement('img');
    image.className = 'poster-img';
    image.src = movie.poster;
    image.alt = `${movie.title} poster`;
    image.loading = compact ? 'lazy' : 'eager';
    image.decoding = 'async';
    poster.append(image);
    return poster;
  }

  poster.style.setProperty('--poster-a', movie.accent[0]);
  poster.style.setProperty('--poster-b', movie.accent[1]);
  poster.append(posterArt(movie));

  const body = el('div', null, 'poster-body');
  body.append(
    el('p', movie.genres.slice(0, 2).join(' · '), 'poster-kicker'),
    el('h3', movie.title, 'poster-title'),
    el('p', `${movie.year} · ${durationLabel(movie.minutes)}`, 'poster-meta')
  );

  poster.append(body, el('span', movie.cert, 'poster-cert'));
  return poster;
}

export const movieMeta = movie =>
  `${movie.year} · ${durationLabel(movie.minutes)} · ${movie.cert}`;

export function starRow(rating, label) {
  const wrap = el('span', null, 'stars');
  const rounded = Math.round(rating);
  wrap.setAttribute('aria-label', label || `${rating} out of 5`);
  wrap.append(el('span', '★★★★★'.slice(0, rounded), 'stars-on'));
  wrap.append(el('span', '☆☆☆☆☆'.slice(0, 5 - rounded), 'stars-off'));
  return wrap;
}

export function ratingBadge(movie) {
  const wrap = el('span', null, 'rating-badge');
  wrap.append(el('span', '★', 'rating-star'), el('span', movie.rating.toFixed(1)));
  wrap.append(el('span', `${movie.votes.toLocaleString('en-GB')} votes`, 'rating-votes'));
  return wrap;
}

export function statusPill(status) {
  const labels = {
    upcoming: 'Upcoming',
    ongoing: 'On now',
    completed: 'Finished',
    cancelled: 'Cancelled',
    confirmed: 'Confirmed'
  };
  return el('span', labels[status] || status, `pill is-${status}`);
}

export function movieCard(movie) {
  const card = el('article', null, 'movie-card');
  const link = el('a', null, 'movie-card-link');
  link.href = `movie.html?id=${encodeURIComponent(movie.id)}`;
  link.setAttribute('aria-label', `${movie.title} — view details and screenings`);

  const body = el('div', null, 'movie-card-body');
  const titleRow = el('div', null, 'movie-card-title');
  titleRow.append(el('h3', movie.title), ratingBadge(movie));

  body.append(
    titleRow,
    el('p', movieMeta(movie), 'movie-card-meta'),
    el('p', movie.genres.join(' · '), 'movie-card-genres')
  );

  link.append(createPoster(movie, { compact: true }), body);
  card.append(link);
  return card;
}

/** "32 seats left" style line, or a sold-out note. */
export function availabilityLine(available, total) {
  const wrap = el('span', null, 'seats-left');
  if (available <= 0) {
    wrap.classList.add('is-sold-out');
    wrap.append(el('strong', 'Sold out'), el('span', ` ${total}/${total} booked`));
    return wrap;
  }
  wrap.append(el('strong', String(available)), el('span', ` of ${total} seats left`));
  return wrap;
}

export function emptyState(title, text, action) {
  const wrap = el('div', null, 'empty-panel');
  wrap.append(el('div', '[]', 'array-symbol'), el('h2', title), el('p', text));
  if (action) {
    const link = el('a', action.label, 'secondary-button');
    link.href = action.href;
    wrap.append(link);
  }
  return wrap;
}

/* ------------------------------------------------------------- countdown -- */

export function countdownParts(target, now = new Date()) {
  const diff = Math.max(0, target.getTime() - now.getTime());
  return {
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
    done: diff === 0
  };
}

/**
 * Fill a container with four countdown cells and keep them ticking.
 * Returns a function that stops the timer.
 */
export function mountCountdown(container, target, titleText = 'Next screening in') {
  container.replaceChildren();
  container.append(el('p', titleText, 'countdown-label'));

  const row = el('div', null, 'countdown-row');
  const cells = ['days', 'hours', 'minutes', 'seconds'].map(key => {
    const cell = el('div', null, 'countdown-cell');
    const value = el('strong', '00');
    const label = el('span', key);
    cell.append(value, label);
    row.append(cell);
    return { key, value };
  });
  container.append(row);

  const paint = () => {
    const parts = countdownParts(target);
    cells.forEach(cell => {
      cell.value.textContent = String(parts[cell.key]).padStart(2, '0');
    });
    if (parts.done) container.classList.add('is-done');
  };

  paint();
  const timer = window.setInterval(paint, 1000);
  return () => window.clearInterval(timer);
}

/* ------------------------------------------------------------ screenings -- */

export const nextUpcomingScreening = screenings => {
  const now = new Date();
  return (
    screenings
      .filter(screening => statusOf(screening) === 'upcoming')
      .sort((a, b) => screeningStart(a) - screeningStart(b))[0] || null
  );
};

/**
 * One screening row: date, time, venue, status and a booking link.
 */
export function screeningRow(screening, movie, availability) {
  const venue = venueById(screening.venueId);
  const status = statusOf(screening, movie);
  const row = el('div', null, `screening-row is-${status}`);

  const when = el('div', null, 'screening-when');
  const dateBlock = el('div', null, 'screening-date');
  dateBlock.append(
    el('strong', formatDate(screening.date, 'day')),
    el('span', timeLabel(screening.time))
  );
  when.append(dateBlock, statusPill(status));

  const where = el('div', null, 'screening-where');
  where.append(el('span', venue.name, 'screening-venue'), el('span', venue.note, 'screening-note'));

  const seats = availability
    ? availabilityLine(availability.available, availability.total)
    : el('span', '—', 'seats-left');

  const action = el('a', null, 'screening-action');
  if (status === 'upcoming' && availability && availability.available > 0) {
    action.href = `booking.html?screening=${encodeURIComponent(screening.id)}`;
    action.textContent = 'Reserve seats';
  } else if (status === 'upcoming' && availability && availability.soldOut) {
    action.href = `booking.html?screening=${encodeURIComponent(screening.id)}`;
    action.textContent = 'Waitlist';
    action.classList.add('is-ghost');
  } else {
    action.setAttribute('aria-disabled', 'true');
    action.textContent = status === 'cancelled' ? 'Cancelled' : 'Finished';
    action.classList.add('is-ghost', 'is-disabled');
  }

  row.append(when, where, seats, action);
  return row;
}
