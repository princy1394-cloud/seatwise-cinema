/**
 * Shared site chrome: mobile navigation, account state and the ticket badge.
 * Loaded by every page.
 */

import { currentUser, listBookings } from './db.js';
import { setTicketBadge } from './ui.js';

const menuButton = document.getElementById('menu-button');
const nav = document.getElementById('main-nav');

function setMenuOpen(open) {
  if (!menuButton || !nav) return;
  menuButton.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('is-open', open);
}

if (menuButton && nav) {
  menuButton.addEventListener('click', () => {
    setMenuOpen(menuButton.getAttribute('aria-expanded') !== 'true');
  });

  nav.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('a')) setMenuOpen(false);
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (menuButton.getAttribute('aria-expanded') !== 'true') return;
    setMenuOpen(false);
    menuButton.focus();
  });
}

/** Dark / light theme toggle. */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem('seatwise.theme', theme); } catch (e) {}
  document.querySelectorAll('.theme-toggle').forEach(btn => {
    btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    btn.innerHTML = theme === 'dark'
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg><span>Light</span>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg><span>Dark</span>';
  });
}

function initThemeToggle() {
  const slot = document.querySelector('[data-account-slot]');
  if (!slot || !slot.parentElement) return;
  // avoid duplicates
  if (slot.parentElement.querySelector('.theme-toggle')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-toggle';
  btn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });
  slot.parentElement.appendChild(btn);
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
}

/** Mark the current page in the navigation. */
function markCurrentPage() {
  if (!nav) return;
  const here = window.location.pathname.split('/').pop() || 'index.html';
  nav.querySelectorAll('a[href]').forEach(link => {
    const target = link.getAttribute('href').split('?')[0];
    if (target === here) link.setAttribute('aria-current', 'page');
  });
}

/** Show the signed-in student in the header, and the admin link for admins. */
function paintAccount() {
  const user = currentUser();
  const slot = document.querySelector('[data-account-slot]');
  const adminLinks = document.querySelectorAll('[data-admin-only]');

  adminLinks.forEach(link => {
    link.hidden = !user || user.role !== 'admin';
  });

  if (!slot) return;
  slot.replaceChildren();

  const link = document.createElement('a');
  link.className = 'account-chip';
  link.href = user ? 'account.html' : 'account.html?mode=login';

  const dot = document.createElement('span');
  dot.className = 'account-dot';
  dot.setAttribute('aria-hidden', 'true');

  const label = document.createElement('span');
  label.textContent = user ? user.name.split(' ')[0] : 'Sign in';

  link.append(dot, label);
  if (user) link.setAttribute('aria-label', `Signed in as ${user.name} — open your account`);
  slot.append(link);
}

function refreshBadge() {
  const user = currentUser();
  const bookings = listBookings().filter(booking => booking.status === 'confirmed');
  const mine = user ? bookings.filter(booking => !booking.userId || booking.userId === user.id) : bookings;
  setTicketBadge(mine.length);
}

markCurrentPage();
paintAccount();
refreshBadge();
initThemeToggle();

window.addEventListener('seatwise:change', () => {
  paintAccount();
  refreshBadge();
});

window.addEventListener('storage', event => {
  if (event.key && !event.key.startsWith('seatwise.campus')) return;
  paintAccount();
  refreshBadge();
});
