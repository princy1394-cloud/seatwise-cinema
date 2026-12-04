/**
 * Ticket dialog and downloadable ticket.
 * Records come from validated storage, and all text is rendered with
 * textContent so a guest name can never become markup.
 */

import { EVENT, PRICE, seatLabel } from './data.js';

function el(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function seatList(record) {
  return record.seats
    .map(([row, col]) => seatLabel(row, col))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .join(', ');
}

export function downloadTicket(record) {
  const lines = [
    'SEATWISE CAMPUS',
    record.id,
    '',
    EVENT.name,
    `${EVENT.dateLong}, ${EVENT.time}`,
    EVENT.venue,
    '',
    `Name: ${record.name}`,
    `Seats: ${seatList(record)}`,
    `Total: GHS ${record.seats.length * PRICE} (pay at the door)`,
    '',
    `Doors open ${EVENT.doors}. Bring this reference.`,
    '',
    'Classroom demo — no payment has been collected.'
  ];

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

export function bookingCard(record, onCancel) {
  const card = document.createElement('article');
  card.className = 'booking-record';
  card.append(
    el('h3', record.id),
    el('p', `Booked for ${record.name}`),
    el('p', `Seats ${seatList(record)} · GH₵ ${record.seats.length * PRICE}`),
    el('p', `${EVENT.name} · ${EVENT.dateLabel} · ${EVENT.time}`),
    el('p', `${EVENT.venue} · Payment at the door`)
  );

  const actions = document.createElement('div');
  actions.className = 'record-actions';

  const download = el('button', 'Download ticket');
  download.type = 'button';
  download.addEventListener('click', () => downloadTicket(record));

  const cancel = el('button', 'Cancel booking', 'cancel-booking');
  cancel.type = 'button';
  cancel.addEventListener('click', () => {
    if (cancel.dataset.confirm !== 'true') {
      cancel.dataset.confirm = 'true';
      cancel.textContent = 'Confirm cancellation';
      return;
    }
    onCancel(record.id);
  });

  actions.append(download, cancel);
  card.append(actions);
  return card;
}

export function renderTicketDialog(refs, records, { single = false, onCancel } = {}) {
  const content = refs.content;
  content.replaceChildren();

  content.append(
    el('p', single ? 'Your campus movie night is booked.' : 'Saved in this browser', 'dialog-kicker')
  );

  const heading = el('h2', single ? 'See you at the movies.' : 'My tickets');
  heading.id = 'dialog-title';
  content.append(heading);

  if (!records.length) {
    content.append(el('p', 'No tickets yet. Pick a seat and make a night of it.', 'dialog-empty'));
  }

  records.forEach(record => content.append(bookingCard(record, onCancel)));

  const link = el('a', 'View all my tickets ↗', 'dialog-link');
  link.href = 'tickets.html';
  content.append(link);

  content.append(
    el(
      'p',
      'Classroom demo: bookings live in this browser’s storage. No payment has been collected.',
      'dialog-note'
    )
  );

  if (!refs.dialog.open) refs.dialog.showModal();
}
