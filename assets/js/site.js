/**
 * Shared site chrome: mobile navigation and the ticket count badge.
 * Loaded by every page.
 */

import { STORAGE_KEY } from './data.js';
import { loadReservations } from './storage.js';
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

function refreshBadge() {
  setTicketBadge(loadReservations().records.length);
}

refreshBadge();

window.addEventListener('storage', event => {
  if (event.key && event.key !== STORAGE_KEY) return;
  refreshBadge();
});
