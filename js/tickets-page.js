/**
 * My tickets: every reservation this student holds, with cancel and download.
 * Cancelling marks the record cancelled and releases its seats through the
 * same storage the booking page reads.
 */

import { money } from './data.js';
import { cancelBooking, currentUser, listBookings, notify } from './db.js';
import { ticketCard } from './tickets.js';
import { el, setTicketBadge, showToast } from './ui.js';

const list = document.getElementById('tickets-list');
const empty = document.getElementById('tickets-empty');
const summary = document.getElementById('tickets-summary');
const filters = document.getElementById('ticket-filters');
const summaryRefs = {
  tickets: document.getElementById('summary-tickets'),
  seats: document.getElementById('summary-seats'),
  total: document.getElementById('summary-total')
};

let filter = 'all';

/** Bookings belonging to this student (guest bookings on this device included). */
function mine() {
  const user = currentUser();
  const all = listBookings();
  if (!user) return all;
  return all.filter(booking => !booking.userId || booking.userId === user.id);
}

function render() {
  if (!list) return;
  const user = currentUser();
  const records = mine().slice().sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const visible = records.filter(record => {
    if (filter === 'cancelled') return record.status === 'cancelled';
    if (filter === 'confirmed') return record.status === 'confirmed';
    return true;
  });

  list.replaceChildren();
  const hasAny = records.length > 0;
  const confirmed = records.filter(record => record.status === 'confirmed');
  const seats = confirmed.reduce((sum, record) => sum + record.seats.length, 0);

  if (empty) empty.hidden = hasAny;
  if (summary) summary.hidden = !hasAny;
  if (filters) filters.hidden = !hasAny;

  if (summaryRefs.tickets) summaryRefs.tickets.textContent = String(confirmed.length);
  if (summaryRefs.seats) summaryRefs.seats.textContent = String(seats);
  if (summaryRefs.total) {
    summaryRefs.total.textContent = money(
      confirmed.reduce((sum, record) => sum + record.seats.length * record.price, 0)
    );
  }

  if (!visible.length && hasAny) {
    list.append(el('p', 'No tickets in this view.', 'rail-empty'));
  }

  visible.forEach(record => list.append(ticketCard(record, { onCancel: handleCancel })));
  setTicketBadge(confirmed.length);

  const who = document.querySelector('[data-ticket-owner]');
  if (who) {
    who.textContent = user
      ? `Signed in as ${user.name} — showing your bookings plus any made on this device as a guest.`
      : 'Not signed in — showing every booking saved in this browser.';
  }
}

function handleCancel(id) {
  const result = cancelBooking(id, { allowAny: true });
  if (!result.ok) {
    showToast(result.error);
    return;
  }
  showToast('Reservation cancelled — those seats are available again.');
  notify();
  render();
}

if (filters) {
  filters.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('.filter-chip') : null;
    if (!button) return;
    filter = button.dataset.filter || 'all';
    filters.querySelectorAll('.filter-chip').forEach(chip => {
      chip.setAttribute('aria-pressed', String(chip.dataset.filter === filter));
    });
    render();
  });
}

render();

window.addEventListener('seatwise:change', render);
window.addEventListener('storage', event => {
  if (event.key && !event.key.startsWith('seatwise.campus')) return;
  render();
});
