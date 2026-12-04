/**
 * My tickets page: list every saved reservation, download a copy or cancel.
 */

import { PRICE, STORAGE_KEY, money } from './data.js';
import { SeatStore } from './store.js';
import { loadReservations, saveReservations } from './storage.js';
import { bookingCard } from './tickets.js';
import { setTicketBadge, showToast } from './ui.js';

const list = document.getElementById('tickets-list');
const empty = document.getElementById('tickets-empty');
const summary = document.getElementById('tickets-summary');
const summaryRefs = {
  tickets: document.getElementById('summary-tickets'),
  seats: document.getElementById('summary-seats'),
  total: document.getElementById('summary-total')
};

const store = new SeatStore();
let warned = false;

function render() {
  const { records, error } = loadReservations();
  store.setReservations(records);

  list.replaceChildren();
  const hasTickets = records.length > 0;
  empty.hidden = hasTickets;
  summary.hidden = !hasTickets;

  const seatCount = records.reduce((total, record) => total + record.seats.length, 0);
  summaryRefs.tickets.textContent = String(records.length);
  summaryRefs.seats.textContent = String(seatCount);
  summaryRefs.total.textContent = money(seatCount * PRICE);

  setTicketBadge(records.length);

  records.forEach(record => {
    list.append(bookingCard(record, cancelBooking));
  });

  if (!warned && (error === 'storage' || error === 'corrupt')) {
    warned = true;
    showToast('Saved tickets could not be read. The list may be incomplete.');
  }
}

function cancelBooking(id) {
  const { records } = loadReservations();
  const remaining = records.filter(record => record.id !== id);
  if (remaining.length === records.length) return;

  if (!saveReservations(remaining)) {
    showToast('Could not update your tickets. Browser storage is unavailable.');
    return;
  }

  showToast('Reservation cancelled — those seats are available again.');
  render();
}

render();

window.addEventListener('storage', event => {
  if (event.key && event.key !== STORAGE_KEY) return;
  render();
});
