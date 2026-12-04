/**
 * The array page: draw the current 6 x 8 grid and a flat 48-element
 * snapshot from the same browser storage used by the booking page.
 */

import { LAYOUT, indexToCell } from './data.js';
import { SeatStore } from './store.js';
import { loadReservations } from './storage.js';
import { buildArrayStrip, paintArray } from './ui.js';

const store = new SeatStore();
store.setReservations(loadReservations().records);

const diagram = document.getElementById('grid-diagram');

store.grid.forEach((row, rowIndex) => {
  const line = document.createElement('div');
  line.className = 'diagram-row';

  const label = document.createElement('span');
  label.className = 'diagram-label';
  label.textContent = String.fromCharCode(65 + rowIndex);
  line.append(label);

  row.forEach((state, colIndex) => {
    const cell = document.createElement('span');
    cell.className = 'diagram-cell';
    cell.dataset.state = String(state);
    cell.textContent = String(state);
    const [rowNumber, colNumber] = indexToCell(rowIndex * LAYOUT.cols + colIndex);
    cell.title = `row ${rowNumber + 1}, seat ${colNumber + 1} · ${state}`;
    line.append(cell);
  });

  diagram.append(line);
});

const strip = buildArrayStrip(document.getElementById('array-strip'));
paintArray(store, strip, {
  elements: document.getElementById('lab-elements'),
  available: document.getElementById('lab-available'),
  booked: document.getElementById('lab-booked'),
  selected: document.getElementById('lab-selected'),
  total: document.getElementById('lab-total'),
  first: document.getElementById('lab-first')
});
