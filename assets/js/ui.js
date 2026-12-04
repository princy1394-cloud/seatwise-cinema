/**
 * DOM views. Every user-provided value is written with textContent (or as an
 * attribute), never interpolated into innerHTML.
 */

import {
  AVAILABLE,
  BOOKED,
  LAYOUT,
  SELECTED,
  SEAT_STATES,
  TOTAL_SEATS,
  indexToCell,
  money,
  seatLabel
} from './data.js';

let toastTimer = null;

export function setTicketBadge(count) {
  document.querySelectorAll('[data-ticket-count]').forEach(element => {
    element.textContent = String(count);
  });
}

export function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 4200);
}

function makeRowLabel(row) {
  const label = document.createElement('span');
  label.className = 'row-label';
  label.setAttribute('aria-hidden', 'true');
  label.textContent = String.fromCharCode(65 + row);
  return label;
}

function makeMark() {
  const mark = document.createElement('span');
  mark.className = 'seat-mark';
  mark.setAttribute('aria-hidden', 'true');
  return mark;
}

/**
 * Render the 6 x 8 seat buttons from LAYOUT.
 * @returns {HTMLButtonElement[]} buttons indexed by flat seat index.
 */
export function buildSeatGrid(container, onToggle) {
  const template = document.getElementById('seat-icon-template');
  const buttons = new Array(TOTAL_SEATS);
  container.replaceChildren();

  for (let row = 0; row < LAYOUT.rows; row += 1) {
    const line = document.createElement('div');
    line.className = 'seat-row';
    line.append(makeRowLabel(row));

    for (let col = 0; col < LAYOUT.cols; col += 1) {
      if (col === LAYOUT.aisleAfter) {
        const aisle = document.createElement('span');
        aisle.className = 'aisle';
        aisle.setAttribute('aria-hidden', 'true');
        line.append(aisle);
      }

      const index = row * LAYOUT.cols + col;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'seat';
      button.dataset.index = String(index);
      if (template) button.append(template.content.cloneNode(true));
      button.append(makeMark());
      button.addEventListener('click', () => onToggle(index));
      buttons[index] = button;
      line.append(button);
    }

    line.append(makeRowLabel(row));
    container.append(line);
  }

  container.addEventListener('keydown', event => {
    const keys = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -LAYOUT.cols, ArrowDown: LAYOUT.cols };
    const delta = keys[event.key];
    if (!delta) return;
    const active = event.target instanceof Element ? event.target.closest('.seat') : null;
    if (!active) return;

    let next = Number(active.dataset.index) + delta;
    while (next >= 0 && next < TOTAL_SEATS && buttons[next].disabled) next += delta;
    if (next < 0 || next >= TOTAL_SEATS) return;

    event.preventDefault();
    buttons[next].focus();
  });

  return buttons;
}

export function paintSeats(store, buttons) {
  buttons.forEach((button, index) => {
    const [row, col] = indexToCell(index);
    const state = store.grid[row][col];

    button.classList.toggle('selected', state === SELECTED);
    button.classList.toggle('booked', state === BOOKED);
    button.disabled = state === BOOKED;
    button.setAttribute('aria-pressed', String(state === SELECTED));
    button.setAttribute('aria-label', `Seat ${seatLabel(row, col)}, ${SEAT_STATES[state]}`);

    const mark = button.querySelector('.seat-mark');
    if (mark) mark.textContent = state === SELECTED ? '✓' : state === BOOKED ? '×' : '';
  });
}

export function renderSelection(store, refs, onRemove) {
  const count = store.selected.length;
  const subtotal = money(store.subtotal());

  refs.availableCount.textContent = String(store.availableCount);
  refs.selectionCount.textContent = `${count} selected`;
  refs.quantity.textContent = `× ${count}`;
  refs.subtotal.textContent = subtotal;

  refs.total.replaceChildren(
    document.createTextNode(subtotal),
    Object.assign(document.createElement('span'), { textContent: '.00' })
  );

  refs.clear.disabled = count === 0;

  const arrow = document.createElement('span');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '↗';
  refs.reserve.replaceChildren(
    document.createTextNode(count ? 'Reserve my seats' : 'Select seats to continue'),
    arrow
  );
  refs.reserve.disabled = count === 0;

  refs.selectedSeats.replaceChildren();
  if (!count) {
    const empty = document.createElement('p');
    empty.className = 'empty-selection';
    empty.append(
      'A great night starts with a seat.',
      document.createElement('br'),
      'Pick yours from the map.'
    );
    refs.selectedSeats.append(empty);
    return;
  }

  store.selectedSorted.forEach(index => {
    const [row, col] = indexToCell(index);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'seat-chip';
    chip.setAttribute('aria-label', `Remove seat ${seatLabel(row, col)}`);
    chip.append(document.createTextNode(seatLabel(row, col)));
    const close = document.createElement('span');
    close.setAttribute('aria-hidden', 'true');
    close.textContent = '×';
    chip.append(close);
    chip.addEventListener('click', () => onRemove(index));
    refs.selectedSeats.append(chip);
  });
}

/** Build the 48-cell flat array strip used by the array inspector. */
export function buildArrayStrip(container) {
  const cells = new Array(TOTAL_SEATS);
  const fragment = document.createDocumentFragment();
  container.replaceChildren();

  for (let index = 0; index < TOTAL_SEATS; index += 1) {
    const [row, col] = indexToCell(index);
    const cell = document.createElement('span');
    cell.className = 'array-cell';
    cell.dataset.state = String(AVAILABLE);

    const label = document.createElement('span');
    label.className = 'array-cell-label';
    label.textContent = seatLabel(row, col);

    const value = document.createElement('span');
    value.className = 'array-cell-value';
    value.textContent = String(AVAILABLE);

    cell.append(label, value);
    cells[index] = cell;
    fragment.append(cell);
  }

  container.append(fragment);
  return cells;
}

export function paintArray(store, cells, refs) {
  cells.forEach((cell, index) => {
    const [row, col] = indexToCell(index);
    const state = store.grid[row][col];
    cell.dataset.state = String(state);
    const value = cell.querySelector('.array-cell-value');
    if (value) value.textContent = String(state);
    cell.title = `index ${index} · seat ${seatLabel(row, col)} · ${SEAT_STATES[state]}`;
  });

  refs.elements.textContent = String(TOTAL_SEATS);
  refs.available.textContent = String(store.availableCount);
  refs.booked.textContent = String(store.bookedCount);
  refs.selected.textContent = String(store.selected.length);
  refs.total.textContent = money(store.subtotal());

  const first = store.firstAvailableIndex;
  refs.first.textContent =
    first === -1
      ? 'none'
      : (() => {
          const [row, col] = indexToCell(first);
          return `index ${first} → ${seatLabel(row, col)}`;
        })();
}
