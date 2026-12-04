/**
 * Home page: live availability and the intro loader.
 */

import { SeatStore } from './store.js';
import { loadReservations } from './storage.js';

const store = new SeatStore();
store.setReservations(loadReservations().records);

const available = document.getElementById('home-available');
if (available) available.textContent = String(store.availableCount);

const loader = document.getElementById('loader');
if (loader && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  loader.hidden = false;
  window.setTimeout(() => {
    loader.hidden = true;
  }, 1600);
}
