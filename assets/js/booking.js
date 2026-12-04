/**
 * Booking page controller.
 *
 *  data.js     configuration and seat helpers
 *  store.js    the array model (2D grid + selected + reservations)
 *  storage.js  validated localStorage persistence
 *  ui.js       DOM rendering
 *  tickets.js  dialog + downloadable ticket
 *  booking.js  events, rendering and the booking flow (this file)
 */

import { LAYOUT, MAX_SEATS, STORAGE_KEY, indexToCell, seatLabel } from './data.js';
import { SeatStore } from './store.js';
import {
  cleanName,
  loadReservations,
  makeBookingId,
  saveReservations
} from './storage.js';
import {
  buildArrayStrip,
  buildSeatGrid,
  paintArray,
  paintSeats,
  renderSelection,
  setTicketBadge,
  showToast
} from './ui.js';
import { renderTicketDialog } from './tickets.js';

const $ = id => document.getElementById(id);

const store = new SeatStore();
const refs = {
  seats: $('seats'),
  availableCount: $('available-count'),
  selectionCount: $('selection-count'),
  selectedSeats: $('selected-seats'),
  quantity: $('quantity-label'),
  subtotal: $('subtotal'),
  total: $('total'),
  reserve: $('reserve-button'),
  clear: $('clear-selection'),
  autoPick: $('auto-pick'),
  form: $('booking-form'),
  name: $('guest-name'),
  nameError: $('name-error'),
  dialog: $('ticket-dialog'),
  dialogContent: $('dialog-content'),
  closeDialog: $('close-dialog'),
  lab: {
    elements: $('lab-elements'),
    available: $('lab-available'),
    booked: $('lab-booked'),
    selected: $('lab-selected'),
    total: $('lab-total'),
    first: $('lab-first'),
    strip: $('array-strip')
  }
};

let seatButtons = [];
let arrayCells = [];
let submitting = false;

function renderAll() {
  paintSeats(store, seatButtons);
  renderSelection(store, refs, removeSeat);
  paintArray(store, arrayCells, refs.lab);
  setTicketBadge(store.reservations.length);
}

function setNameError(message) {
  refs.nameError.textContent = message;
  refs.nameError.hidden = !message;
  refs.name.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function toggleSeat(index) {
  const result = store.toggle(index);
  if (!result.ok) {
    if (result.reason === 'limit') showToast(`You can reserve up to ${MAX_SEATS} seats at a time.`);
    else if (result.reason === 'booked') showToast('That seat is already booked.');
    return;
  }
  renderAll();
}

function removeSeat(index) {
  store.toggle(index);
  renderAll();
  if (seatButtons[index]) seatButtons[index].focus();
}

function pickBestSeats() {
  const chosen = store.autoPick(2);
  if (!chosen.length) {
    showToast('No seats are available right now.');
    return;
  }
  renderAll();
  const labels = chosen.map(index => {
    const [row, col] = indexToCell(index);
    return seatLabel(row, col);
  });
  showToast(`Auto-picked ${labels.join(' + ')} using array filtering.`);
  if (seatButtons[chosen[0]]) seatButtons[chosen[0]].focus();
}

function showTickets(records, single = false) {
  renderTicketDialog(
    { dialog: refs.dialog, content: refs.dialogContent },
    records,
    { single, onCancel: cancelBooking }
  );
}

function cancelBooking(id) {
  const remaining = store.reservations.filter(record => record.id !== id);
  if (remaining.length === store.reservations.length) return;

  if (!saveReservations(remaining)) {
    showToast('Could not update your tickets. Browser storage is unavailable.');
    return;
  }

  store.setReservations(remaining);
  renderAll();
  showToast('Reservation cancelled — those seats are available again.');
  showTickets(remaining);
}

async function handleSubmit(event) {
  event.preventDefault();
  if (submitting) return;

  const name = cleanName(refs.name.value);
  if (!name) {
    setNameError('Enter the name to print on your ticket.');
    refs.name.focus();
    return;
  }
  setNameError('');
  if (!store.selected.length) return;

  submitting = true;
  refs.reserve.disabled = true;
  const chosen = store.selected.slice();

  const commit = () => {
    const latest = loadReservations().records;
    store.setReservations(latest);

    if (chosen.some(index => store.isBooked(index))) {
      renderAll();
      showToast('Those seats were just booked in another tab. Please pick again.');
      return;
    }

    const record = {
      id: makeBookingId(),
      name,
      seats: chosen.map(indexToCell),
      createdAt: new Date().toISOString()
    };

    const next = latest.concat([record]);
    if (!saveReservations(next)) {
      showToast('Your browser could not save the booking. Check that storage is enabled.');
      return;
    }

    store.setReservations(next);
    store.clear();
    refs.form.reset();
    setNameError('');
    renderAll();
    showTickets([record], true);
    showToast(
      `Booked ${record.seats.length} seat${record.seats.length === 1 ? '' : 's'} — reference ${record.id}`
    );
  };

  try {
    if (navigator.locks && typeof navigator.locks.request === 'function') {
      await navigator.locks.request('seatwise-booking', commit);
    } else {
      commit();
    }
  } finally {
    submitting = false;
    renderAll();
  }
}

function bindEvents() {
  refs.clear.addEventListener('click', () => {
    store.clear();
    renderAll();
  });

  refs.autoPick.addEventListener('click', pickBestSeats);

  refs.form.addEventListener('submit', handleSubmit);
  refs.name.addEventListener('input', () => setNameError(''));

  refs.closeDialog.addEventListener('click', () => refs.dialog.close());

  refs.dialog.addEventListener('click', event => {
    if (event.target !== refs.dialog) return;
    const rect = refs.dialog.getBoundingClientRect();
    const outside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (outside) refs.dialog.close();
  });

  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    const before = store.reservations.length;
    const { records } = loadReservations();
    store.setReservations(records);
    renderAll();
    if (records.length !== before) {
      showToast('Tickets changed in another tab — the seat map is refreshed.');
    }
    if (refs.dialog.open) showTickets(records);
  });
}

function init() {
  const { records, error } = loadReservations();
  store.setReservations(records);

  seatButtons = buildSeatGrid(refs.seats, toggleSeat);
  arrayCells = buildArrayStrip(refs.lab.strip);

  bindEvents();
  renderAll();

  if (error === 'storage') {
    showToast('Browser storage is unavailable. You can still explore the seat map.');
  } else if (error === 'corrupt') {
    showToast('Saved tickets could not be read, so the demo seating was reset.');
  }

  // Exposed for the presentation console.
  window.seatWise = Object.freeze({
    store,
    layout: LAYOUT
  });
}

init();
