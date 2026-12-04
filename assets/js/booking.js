/**
 * Booking page controller.
 *
 *  data.js     venue shapes, screening records, seat helpers
 *  db.js       seat availability + booking creation (re-checked on save)
 *  store.js    the array model (2D grid + selected + bookings)
 *  ui.js       seat grid, summary and the array inspector
 *  tickets.js  confirmation dialog
 *  booking.js  this file: URL routing, events and the booking flow
 */

import {
  MAX_SEATS,
  formatDate,
  timeLabel,
  venueById
} from './data.js';
import {
  availabilityFor,
  bookedIndexesFor,
  createBooking,
  currentUser,
  getMovie,
  getScreening,
  listBookings,
  listScreenings,
  screeningsForMovie
} from './db.js';
import { SeatStore } from './store.js';
import { createPoster } from './components.js';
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
const params = new URLSearchParams(window.location.search);

/* ------------------------------------------------------------- routing --- */

const nextUpcoming = listScreenings()
  .filter(screening => !screening.cancelled)
  .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))[0];

const requestedId = params.get('screening');
const screening = (requestedId && getScreening(requestedId)) || nextUpcoming;

if (!screening) {
  $('booking-layout').hidden = true;
  $('booking-closed').hidden = false;
} else if (!currentUser()) {
  $('booking-layout').hidden = true;
  const auth = $('booking-auth');
  if (auth) auth.hidden = false;
} else {
  start();
}

function start() {
  const movie = getMovie(screening.movieId);
  const venue = venueById(screening.venueId);
  const user = currentUser();

  /* -------------------------------------------------- screening context -- */

  const title = $('booking-title');
  if (title) title.textContent = movie ? movie.title : 'Campus screening';
  const kicker = $('booking-kicker');
  if (kicker) {
    kicker.textContent = `${formatDate(screening.date, 'long')} · ${timeLabel(screening.time)}`;
  }
  const venueSlot = $('booking-venue');
  if (venueSlot) venueSlot.textContent = `${venue.name} · ${venue.note}`;
  const posterSlot = $('booking-poster');
  if (posterSlot && movie) posterSlot.append(createPoster(movie, { compact: true }));
  const panelTitle = $('panel-title');
  if (panelTitle) panelTitle.textContent = movie ? movie.title : 'Campus screening';
  const panelWhen = $('panel-when');
  if (panelWhen) panelWhen.textContent = `${formatDate(screening.date, 'day')} · ${timeLabel(screening.time)}`;
  const panelVenue = $('panel-venue');
  if (panelVenue) panelVenue.textContent = venue.name;

  const availabilityCount = availabilityFor(screening.id);
  const totalSlot = $('booking-total');
  if (totalSlot) totalSlot.textContent = String(availabilityCount.total);
  const mapRows = $('map-rows');
  if (mapRows) mapRows.textContent = `${venue.rows} rows · ${venue.cols} seats per row`;
  const mapPrice = $('map-price');
  if (mapPrice) mapPrice.textContent = `GH₵ ${screening.price} / seat`;

  if (movie) document.title = `Reserve · ${movie.title} · SeatWise`;

  // Other screenings of the same film, as links.
  const switcher = $('other-screenings');
  if (switcher && movie) {
    const siblings = screeningsForMovie(movie.id).filter(item => item.id !== screening.id);
    if (siblings.length) {
      switcher.append($('other-screenings-label') || document.createTextNode('Other screenings: '));
      siblings.slice(0, 4).forEach(item => {
        const link = document.createElement('a');
        link.className = 'screening-link';
        link.href = `booking.html?screening=${encodeURIComponent(item.id)}`;
        link.textContent = `${formatDate(item.date, 'day')} ${timeLabel(item.time)}`;
        switcher.append(link);
      });
    }
  }

  /* ------------------------------------------------------- the model ---- */

  const store = new SeatStore({
    rows: venue.rows,
    cols: venue.cols,
    aisleAfter: venue.aisleAfter,
    booked: venue.seeded ? undefined : [],
    price: screening.price,
    maxSeats: MAX_SEATS
  });

  const confirmedHere = () =>
    listBookings().filter(
      booking => booking.screeningId === screening.id && booking.status === 'confirmed'
    );

  store.setReservations(confirmedHere());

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
    email: $('guest-email'),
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
    setTicketBadge(confirmedHere().length);

    const soldOut = $('sold-out-note');
    if (soldOut) soldOut.hidden = store.availableCount > 0;
    if (refs.reserve && store.availableCount === 0) refs.reserve.disabled = true;
  }

  function setNameError(message) {
    if (!refs.nameError) return;
    refs.nameError.textContent = message;
    refs.nameError.hidden = !message;
    refs.name.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function toggleSeat(index) {
    const result = store.toggle(index);
    if (!result.ok) {
      if (result.reason === 'limit') {
        showToast(`You can reserve up to ${MAX_SEATS} seats at a time.`);
      } else if (result.reason === 'booked') {
        showToast('That seat is already booked for this screening.');
      }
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
      showToast('No seats are available for this screening.');
      return;
    }
    renderAll();
    showToast(`Auto-picked ${store.seatLabels(chosen).join(' + ')} using array filtering.`);
    if (seatButtons[chosen[0]]) seatButtons[chosen[0]].focus();
  }

  /* ----------------------------------------------------------- the save -- */

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const name = refs.name.value;
    if (!name.trim()) {
      setNameError('Enter the name to print on your ticket.');
      refs.name.focus();
      return;
    }
    setNameError('');
    if (!store.selected.length) return;

    submitting = true;
    refs.reserve.disabled = true;
    const chosen = store.selectedCells();
    const email = refs.email ? refs.email.value : '';
    const active = currentUser();

    const commit = () => {
      // Availability is re-checked inside createBooking(), not trusted from UI.
      const result = createBooking({
        screeningId: screening.id,
        seats: chosen,
        name,
        email,
        userId: active ? active.id : ''
      });

      if (!result.ok) {
        store.setReservations(confirmedHere());
        renderAll();
        if (result.reason === 'taken') {
          showToast('Those seats were just taken. The map has been refreshed — pick again.');
        } else if (result.reason === 'screening-completed' || result.reason === 'screening-ongoing') {
          showToast('Booking for this screening is closed.');
        } else {
          showToast('That booking could not be saved. Check your details and try again.');
        }
        return;
      }

      store.setReservations(confirmedHere());
      store.clear();
      refs.form.reset();
      if (active) refs.name.value = active.name;
      renderAll();
      renderTicketDialog({ dialog: refs.dialog, content: refs.dialogContent }, result.booking);
      showToast(
        `Booked ${result.booking.seats.length} seat${result.booking.seats.length === 1 ? '' : 's'} — reference ${result.booking.id}`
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

  /* ------------------------------------------------------------- events -- */

  function bindEvents() {
    if (refs.clear) {
      refs.clear.addEventListener('click', () => {
        store.clear();
        renderAll();
      });
    }

    if (refs.autoPick) refs.autoPick.addEventListener('click', pickBestSeats);
    if (refs.form) refs.form.addEventListener('submit', handleSubmit);
    if (refs.name) refs.name.addEventListener('input', () => setNameError(''));

    if (refs.closeDialog) refs.closeDialog.addEventListener('click', () => refs.dialog.close());

    if (refs.dialog) {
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
    }

    window.addEventListener('storage', event => {
      if (event.key && !event.key.startsWith('seatwise.campus')) return;
      store.setReservations(confirmedHere());
      renderAll();
      showToast('Seats changed in another tab — the map is refreshed.');
    });
  }

  /* --------------------------------------------------------------- init -- */

  seatButtons = buildSeatGrid(refs.seats, toggleSeat, venue);
  arrayCells = buildArrayStrip(refs.lab.strip, venue);

  if (user && refs.name) refs.name.value = user.name;
  if (user && refs.email && user.email) refs.email.value = user.email;

  bindEvents();
  renderAll();

  const availability = availabilityFor(screening.id);
  if (availability.available === 0) {
    showToast('This screening is sold out — every seat is taken.');
  }

  // Exposed for the presentation console.
  window.seatWise = Object.freeze({
    store,
    layout: venue,
    screening,
    availability
  });
}
