/**
 * Static configuration for the SeatWise Campus demo.
 * Frozen so no view code can mutate the single source of truth.
 */

export const EVENT = Object.freeze({
  name: 'Campus Movie Night',
  club: 'Campus Film Club',
  dateShort: '20 Nov',
  dateLabel: 'Fri, 20 Nov 2026',
  dateLong: '20 November 2026',
  time: '6:30 PM',
  venue: 'Auditorium 900',
  doors: '6:00 PM'
});

export const LAYOUT = Object.freeze({ rows: 6, cols: 8, aisleAfter: 4 });
export const PRICE = 25;
export const MAX_SEATS = 6;
export const CURRENCY = 'GH₵';
export const TOTAL_SEATS = LAYOUT.rows * LAYOUT.cols;

/* Seat states, stored as numbers in the grid. */
export const AVAILABLE = 0;
export const SELECTED = 1;
export const BOOKED = 2;
export const SEAT_STATES = Object.freeze(['available', 'selected', 'booked']);

/* Auditiorium seats sold before the demo opens (0-based flat indexes). */
export const INITIAL_BOOKED = Object.freeze([2, 3, 12, 13, 24, 25, 38, 39]);

export const STORAGE_KEY = 'seatwise-campus-v2';
export const MAX_RESERVATIONS = 25;
export const NAME_MAX = 60;

export const seatLabel = (row, col) => `${String.fromCharCode(65 + row)}${col + 1}`;
export const cellToIndex = (row, col) => row * LAYOUT.cols + col;
export const indexToCell = index => [Math.floor(index / LAYOUT.cols), index % LAYOUT.cols];
export const isValidCell = (row, col) =>
  Number.isInteger(row) && Number.isInteger(col) &&
  row >= 0 && row < LAYOUT.rows && col >= 0 && col < LAYOUT.cols;
export const isValidIndex = index =>
  Number.isInteger(index) && index >= 0 && index < TOTAL_SEATS;
export const money = amount => `${CURRENCY} ${amount}`;
