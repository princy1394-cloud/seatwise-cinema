/**
 * Student account: register, sign in, profile, favourites, reviews.
 *
 * Passwords are hashed with PBKDF2-SHA256 before storage; the plain password
 * is never written anywhere. Because this build has no server, the hash lives
 * in localStorage and the "session" is a local record — see README.
 */

import { formatDate, money } from './data.js';
import {
  currentUser,
  isCampusEmail,
  listBookings,
  listFavourites,
  listMovies,
  listReviews,
  login,
  logout,
  notify,
  register,
  passwordIsStrong,
  PASSWORD_RULE
} from './db.js';
import { movieCard } from './components.js';
import { el, showToast } from './ui.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(window.location.search);

const authPanel = $('auth-panel');
const accountPanel = $('account-panel');

function setMode(mode) {
  const isRegister = mode === 'register';
  const loginBox = $('login-form');
  const registerBox = $('register-form');
  if (loginBox) loginBox.hidden = isRegister;
  if (registerBox) registerBox.hidden = !isRegister;

  document.querySelectorAll('[data-auth-tab]').forEach(tab => {
    tab.setAttribute('aria-selected', String(tab.dataset.authTab === mode));
  });
}

document.querySelectorAll('[data-auth-tab]').forEach(tab => {
  tab.addEventListener('click', () => {
    setMode(tab.dataset.authTab);
    const next = tab.dataset.authTab === 'register' ? '?mode=register' : '?mode=login';
    window.history.replaceState({}, '', `account.html${next}`);
  });
});

/* ----------------------------------------------------------------- login -- */

const loginForm = $('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const errorSlot = $('login-error');
    const button = $('login-submit');
    errorSlot.hidden = true;
    button.disabled = true;
    button.textContent = 'Signing in…';

    let result;
    try {
      result = await login($('login-email').value, $('login-password').value);
    } catch (error) {
      button.disabled = false;
      button.textContent = 'Sign in';
      errorSlot.textContent = 'Something went wrong. Please try again.';
      errorSlot.hidden = false;
      return;
    }
    button.disabled = false;
    button.textContent = 'Sign in';

    if (!result || !result.ok) {
      errorSlot.textContent = (result && result.error) || 'Email or password is incorrect.';
      errorSlot.hidden = false;
      return;
    }

    showToast(`Welcome back, ${result.user.name.split(' ')[0]}.`);
    loginForm.reset();
    paint();
  });
}

/* -------------------------------------------------------------- register -- */

const registerForm = $('register-form');
if (registerForm) {
  registerForm.addEventListener('submit', async event => {
    event.preventDefault();
    const errorSlot = $('register-error');
    const button = $('register-submit');
    errorSlot.hidden = true;

    const password = $('register-password').value;
    if (!passwordIsStrong(password)) {
      errorSlot.textContent = `Weak password. ${PASSWORD_RULE}`;
      errorSlot.hidden = false;
      return;
    }

    button.disabled = true;
    button.textContent = 'Creating account…';

    let result;
    try {
      result = await register({
        name: $('register-name').value,
        email: $('register-email').value,
        password,
        studentId: $('register-student-id').value,
        programme: $('register-programme').value
      });
    } catch (error) {
      button.disabled = false;
      button.textContent = 'Create account';
      errorSlot.textContent = 'Something went wrong. Please try again.';
      errorSlot.hidden = false;
      return;
    }

    button.disabled = false;
    button.textContent = 'Create account';

    if (!result || !result.ok) {
      errorSlot.textContent = (result && result.error) || 'Could not create your account.';
      errorSlot.hidden = false;
      return;
    }

    showToast(`Account created — welcome, ${result.user.name.split(' ')[0]}.`);
    registerForm.reset();
    paint();
  });
}

/* ---------------------------------------------------------------- logout -- */

const logoutButton = $('logout-button');
if (logoutButton) {
  logoutButton.addEventListener('click', () => {
    logout();
    showToast('Signed out.');
    paint();
  });
}

/* --------------------------------------------------------------- profile -- */

function paint() {
  const user = currentUser();
  if (!user) {
    if (authPanel) authPanel.hidden = false;
    if (accountPanel) accountPanel.hidden = true;
    setMode(params.get('mode') === 'register' ? 'register' : 'login');
    return;
  }

  if (authPanel) authPanel.hidden = true;
  if (accountPanel) accountPanel.hidden = false;

  const nameSlot = $('account-name');
  if (nameSlot) nameSlot.textContent = user.name;
  const emailSlot = $('account-email');
  if (emailSlot) emailSlot.textContent = user.email;
  const roleSlot = $('account-role');
  if (roleSlot) roleSlot.textContent = user.role === 'admin' ? 'Administrator' : 'Student';
  const idSlot = $('account-student-id');
  if (idSlot) idSlot.textContent = user.studentId || 'Not provided';
  const programmeSlot = $('account-programme');
  if (programmeSlot) programmeSlot.textContent = user.programme || 'Not provided';
  const since = $('account-since');
  if (since) since.textContent = formatDate(String(user.createdAt).slice(0, 10), 'long');

  const verified = $('account-verified');
  if (verified) {
    const campus = isCampusEmail(user.email);
    verified.textContent = campus ? 'Campus email verified' : 'Email not a campus address';
    verified.classList.toggle('is-verified', campus);
  }

  const adminLink = $('account-admin-link');
  if (adminLink) adminLink.hidden = user.role !== 'admin';

  paintStats(user);
  paintFavourites(user);
  paintBookings(user);
  paintReviews(user);
}

function paintStats(user) {
  const bookings = listBookings().filter(
    booking => booking.status === 'confirmed' && booking.userId === user.id
  );
  const seats = bookings.reduce((sum, booking) => sum + booking.seats.length, 0);
  const favourites = listFavourites(user.id);
  const reviews = listMovies().filter(movie => listReviews(movie.id).some(review => review.userId === user.id));

  const set = (id, value) => {
    const node = $(id);
    if (node) node.textContent = String(value);
  };
  set('stat-bookings', bookings.length);
  set('stat-seats', seats);
  set('stat-favourites', favourites.length);
  set('stat-reviews', reviews.length);

  const spend = $('stat-spend');
  if (spend) spend.textContent = money(bookings.reduce((sum, booking) => sum + booking.seats.length * booking.price, 0));
}

function paintFavourites(user) {
  const grid = $('account-favourites');
  if (!grid) return;
  const ids = listFavourites(user.id);
  const movies = listMovies().filter(movie => ids.includes(movie.id));

  grid.replaceChildren();
  if (!movies.length) {
    grid.append(el('p', 'No favourites yet. Tap ♡ on any movie page to save it here.', 'rail-empty'));
    return;
  }
  movies.forEach(movie => grid.append(movieCard(movie)));
}

function paintBookings(user) {
  const list = $('account-bookings');
  if (!list) return;
  const bookings = listBookings().filter(
    booking => booking.userId === user.id
  );
  list.replaceChildren();

  if (!bookings.length) {
    list.append(el('p', 'No reservations yet.', 'rail-empty'));
    return;
  }

  bookings
    .slice()
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, 4)
    .forEach(booking => {
      const row = el('a', null, 'account-booking');
      row.href = 'tickets.html';
      row.append(
        el('span', booking.id, 'account-booking-ref'),
        el('span', `${booking.seats.length} seat${booking.seats.length === 1 ? '' : 's'}`, 'account-booking-seats'),
        el('span', booking.status, `pill is-${booking.status}`)
      );
      list.append(row);
    });
}

function paintReviews(user) {
  const list = $('account-reviews');
  if (!list) return;
  const reviews = [];
  listMovies().forEach(movie => {
    listReviews(movie.id)
      .filter(review => review.userId === user.id)
      .forEach(review => reviews.push({ movie, review }));
  });

  list.replaceChildren();
  if (!reviews.length) {
    list.append(el('p', 'You have not reviewed anything yet.', 'rail-empty'));
    return;
  }

  reviews.forEach(({ movie, review }) => {
    const card = el('article', null, 'account-review');
    const head = el('div', null, 'review-head');
    head.append(el('strong', movie.title), el('span', `${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}`, 'stars-on'));
    card.append(head);
    if (review.text) card.append(el('p', review.text, 'review-text'));
    list.append(card);
  });
}

paint();

window.addEventListener('seatwise:change', paint);

/* Password visibility toggles */
document.querySelectorAll('.password-toggle').forEach(button => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.target);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.textContent = show ? '🙈' : '👁';
    button.setAttribute('aria-pressed', String(show));
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
});
