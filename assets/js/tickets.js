/**
 * Digital ticket: card, printable copy and the confirmation dialog.
 * Records come from validated storage, and all text is rendered with
 * textContent so a guest name can never become markup.
 */

import {
  durationLabel,
  formatDate,
  money,
  seatLabel,
  statusOf,
  timeLabel,
  venueById
} from './data.js';
import { getMovie, getScreening } from './db.js';
import { el } from './ui.js';
import { statusPill } from './components.js';

export function seatList(record) {
  return record.seats
    .map(([row, col]) => seatLabel(row, col))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .join(', ');
}

export function bookingFacts(record) {
  const screening = getScreening(record.screeningId);
  const movie = screening ? getMovie(screening.movieId) : null;
  const venue = screening ? venueById(screening.venueId) : venueById('aud-900');
  return {
    screening,
    movie,
    venue,
    title: movie ? movie.title : 'Campus screening',
    dateLabel: screening ? formatDate(screening.date, 'long') : 'Date to be confirmed',
    timeLabel: screening ? timeLabel(screening.time) : '',
    runtime: movie ? durationLabel(movie.minutes) : '',
    price: record.price
  };
}

/** A barcode-style stub drawn from the booking reference (not a QR code). */
function ticketStub(record) {
  const stub = el('div', null, 'ticket-stub');
  const bars = el('div', null, 'ticket-bars');
  bars.setAttribute('aria-hidden', 'true');

  const source = record.id.replace(/[^A-Z0-9]/g, '');
  for (let index = 0; index < source.length * 3; index += 1) {
    const charCode = source.charCodeAt(index % source.length) + index * 7;
    const bar = el('i');
    bar.style.width = `${2 + (charCode % 3)}px`;
    bar.style.height = `${18 + (charCode % 16)}px`;
    bars.append(bar);
  }

  stub.append(bars, el('span', record.id, 'ticket-ref'));
  return stub;
}

/** A QR-style scan code derived from the booking reference. */
function scanCode(record) {
  const wrap = el('div', null, 'ticket-scan');
  const grid = el('div', null, 'scan-grid');
  grid.setAttribute('aria-hidden', 'true');
  const size = 21;
  const seed = [...record.id].reduce((total, char) => total + char.charCodeAt(0), 0);

  function finder(r, c) {
    const corners = [[0, 0], [0, size - 7], [size - 7, 0]];
    for (const [fr, fc] of corners) {
      if (r >= fr && r < fr + 7 && c >= fc && c < fc + 7) {
        const rr = r - fr;
        const cc = c - fc;
        if (rr === 0 || rr === 6 || cc === 0 || cc === 6) return true;
        if (rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4) return true;
        return false;
      }
    }
    return null;
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const cell = el('span', null, 'scan-cell');
      const f = finder(r, c);
      const on = f === null
        ? ((seed * (r * 31 + c * 17 + 1) + r * c * 13) % 97) < 46
        : f;
      if (on) cell.classList.add('is-on');
      grid.append(cell);
    }
  }

  wrap.append(grid, el('span', record.id, 'scan-code'));
  wrap.append(el('p', 'Scan at the door', 'scan-label'));
  return wrap;
}

export function downloadTicket(record) {
  const facts = bookingFacts(record);
  const lines = [
    'SEATWISE CAMPUS — RESERVATION CONFIRMATION',
    record.id,
    '',
    facts.title,
    `${facts.dateLabel} at ${facts.timeLabel}`,
    `${facts.venue.name} — ${facts.venue.note}`,
    '',
    `Name: ${record.name}`,
    record.email ? `Email: ${record.email}` : '',
    `Seats: ${seatList(record)} (${record.seats.length})`,
    `Total: ${money(record.seats.length * facts.price)} — pay at the door`,
    `Status: ${record.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`,
    record.checkedIn ? 'Checked in at the door.' : '',
    '',
    'Doors open 30 minutes before the film.',
    'This is a classroom demo: no payment has been collected.'
  ].filter(line => line !== '');

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${record.id}.txt`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * One ticket card.
 * @param {object} record booking record
 * @param {{onCancel?: Function, actions?: boolean}} options
 */
export function ticketCard(record, { onCancel, actions = true } = {}) {
  const facts = bookingFacts(record);
  const card = el('article', null, `ticket-card is-${record.status}`);

  const head = el('div', null, 'ticket-head');
  const titleBlock = el('div');
  titleBlock.append(
    el('p', facts.movie ? facts.movie.genres.join(' · ') : 'Campus Film Club', 'ticket-kicker'),
    el('h3', facts.title),
    el('p', `${facts.dateLabel} · ${facts.timeLabel}`, 'ticket-when')
  );
  head.append(titleBlock, statusPill(record.checkedIn ? 'confirmed' : record.status));

  const factsGrid = el('dl', null, 'ticket-facts');
  const rows = [
    ['Booking ref', record.id],
    ['Name', record.name],
    ['Venue', facts.venue.name],
    ['Seats', seatList(record)],
    ['Total', money(record.seats.length * facts.price)],
    ['Runtime', facts.runtime]
  ];

  rows.forEach(([label, value]) => {
    const row = el('div');
    row.append(el('dt', label), el('dd', value));
    factsGrid.append(row);
  });

  const body = el('div', null, 'ticket-body');
  body.append(head, factsGrid);

  const aside = el('div', null, 'ticket-aside');
  aside.append(el('p', 'ADMIT ONE', 'ticket-admit'));
  aside.append(ticketStub(record));
  aside.append(scanCode(record));
  if (record.checkedIn) aside.append(el('p', 'Checked in at the door', 'ticket-checked'));

  card.append(body, aside);

  if (actions) {
    const actionsRow = el('div', null, 'record-actions');
    const download = el('button', 'Download ticket');
    download.type = 'button';
    download.addEventListener('click', () => downloadTicket(record));

    const cancel = el('button', 'Cancel booking', 'cancel-booking');
    cancel.type = 'button';
    cancel.disabled = record.status === 'cancelled' || record.checkedIn;
    cancel.addEventListener('click', () => {
      if (cancel.dataset.confirm !== 'true') {
        cancel.dataset.confirm = 'true';
        cancel.textContent = 'Confirm cancellation';
        return;
      }
      if (onCancel) onCancel(record.id);
    });

    actionsRow.append(download, cancel);
    card.append(actionsRow);
  }

  if (record.status === 'cancelled') {
    card.append(el('p', 'Cancelled — these seats were released back to the hall.', 'ticket-note'));
  }

  return card;
}

export function renderTicketDialog(refs, record) {
  const content = refs.content;
  content.replaceChildren();
  const facts = bookingFacts(record);

  content.append(el('p', 'Your campus cinema is reserved.', 'dialog-kicker'));
  const heading = el('h2', 'See you at the movies.');
  heading.id = 'dialog-title';
  content.append(heading);

  content.append(
    el(
      'p',
      `${facts.title} · ${facts.dateLabel} · ${facts.timeLabel} · ${facts.venue.name}. Booking reference ${record.id}.`,
      'dialog-lead'
    )
  );

  content.append(ticketCard(record, { actions: false }));

  const actions = el('div', null, 'dialog-actions');
  const download = el('button', 'Download ticket', 'primary-button');
  download.type = 'button';
  download.addEventListener('click', () => downloadTicket(record));

  const view = el('a', 'View my tickets ↗', 'secondary-button');
  view.href = 'tickets.html';

  actions.append(download, view);
  content.append(actions);

  content.append(
    el(
      'p',
      'Classroom demo: this reservation lives in this browser and no payment has been collected.',
      'dialog-note'
    )
  );

  if (!refs.dialog.open) refs.dialog.showModal();
}

export { statusOf };
