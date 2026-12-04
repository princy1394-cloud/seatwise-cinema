/**
 * SeatStore — the array-powered seat model.
 *
 * The room is a rows × cols two-dimensional array of numbers:
 *   0 = available, 1 = selected, 2 = booked
 * Selected seats live in a separate one-dimensional array, and bookings are
 * records whose seats are [row, col] pairs.
 *
 * The store is layout-agnostic so every venue (6×8, 5×6, 4×6) uses the same
 * code, which is the point: nested array traversal, not a hard-coded grid.
 */

import {
  AVAILABLE,
  BOOKED,
  INITIAL_BOOKED,
  LAYOUT,
  MAX_SEATS,
  PRICE,
  SELECTED,
  cellToIndex,
  indexToCell,
  isValidCell,
  isValidIndex,
  seatLabel
} from './data.js';

export class SeatStore {
  /**
   * @param {{rows?:number, cols?:number, aisleAfter?:number, booked?:number[],
   *          price?:number, maxSeats?:number}} options
   */
  constructor(options = {}) {
    const rows = Number.isInteger(options.rows) && options.rows > 0 ? options.rows : LAYOUT.rows;
    const cols = Number.isInteger(options.cols) && options.cols > 0 ? options.cols : LAYOUT.cols;

    this.layout = {
      rows,
      cols,
      aisleAfter: Number.isInteger(options.aisleAfter) ? options.aisleAfter : LAYOUT.aisleAfter
    };
    this.price = Number.isFinite(options.price) ? options.price : PRICE;
    this.maxSeats = Number.isInteger(options.maxSeats) ? options.maxSeats : MAX_SEATS;

    // Seats sold before the demo opens, as flat indexes for this layout.
    this.baseBooked = Array.isArray(options.booked)
      ? options.booked.filter(index => Number.isInteger(index) && index >= 0 && index < rows * cols)
      : this.layout.rows === LAYOUT.rows && this.layout.cols === LAYOUT.cols
        ? [...INITIAL_BOOKED]
        : [];

    this.grid = Array.from({ length: rows }, () => new Array(cols).fill(AVAILABLE));
    this.selected = [];
    this.reservations = [];

    this.sync();
  }

  get totalSeats() {
    return this.layout.rows * this.layout.cols;
  }

  /** Replace the booking array and rebuild the grid from it. */
  setReservations(reservations) {
    this.reservations = Array.isArray(reservations) ? reservations : [];
    this.sync();
  }

  /** Rebuild every cell, then re-apply the current selection. */
  sync() {
    this.grid.forEach(row => row.fill(AVAILABLE));

    const bookedIndexes = [...this.baseBooked];
    this.reservations.forEach(booking => {
      booking.seats.forEach(([row, col]) => {
        bookedIndexes.push(cellToIndex(row, col, this.layout.cols));
      });
    });

    bookedIndexes.forEach(index => {
      const row = Math.floor(index / this.layout.cols);
      const col = index % this.layout.cols;
      if (this.grid[row] && this.grid[row][col] !== undefined) this.grid[row][col] = BOOKED;
    });

    // A seat booked elsewhere can never stay selected.
    this.selected = this.selected.filter(index => {
      const [row, col] = indexToCell(index, this.layout.cols);
      return this.grid[row][col] !== BOOKED;
    });

    this.selected.forEach(index => {
      const [row, col] = indexToCell(index, this.layout.cols);
      this.grid[row][col] = SELECTED;
    });
  }

  /** Flat view of the 2D grid. */
  get flat() {
    return this.grid.flat();
  }

  get availableIndexes() {
    const available = [];
    this.grid.forEach((row, rowIndex) => {
      row.forEach((state, colIndex) => {
        if (state !== BOOKED) {
          available.push(cellToIndex(rowIndex, colIndex, this.layout.cols));
        }
      });
    });
    return available;
  }

  get bookedIndexes() {
    return this.flat
      .map((state, index) => (state === BOOKED ? index : -1))
      .filter(index => index !== -1);
  }

  get availableCount() {
    return this.flat.filter(state => state !== BOOKED).length;
  }

  get bookedCount() {
    return this.flat.filter(state => state === BOOKED).length;
  }

  get firstAvailableIndex() {
    return this.flat.findIndex(state => state !== BOOKED);
  }

  get selectedSorted() {
    return this.selected.slice().sort((a, b) => a - b);
  }

  get subtotal() {
    return this.selected.length * this.price;
  }

  subtotalFor(count = this.selected.length) {
    return count * this.price;
  }

  isBooked(index) {
    if (!isValidIndex(index, this.totalSeats)) return false;
    const [row, col] = indexToCell(index, this.layout.cols);
    return this.grid[row][col] === BOOKED;
  }

  seatName(index) {
    const [row, col] = indexToCell(index, this.layout.cols);
    return seatLabel(row, col);
  }

  /**
   * Add or remove one seat index.
   * @returns {{ok: boolean, reason?: 'invalid'|'booked'|'limit'}}
   */
  toggle(index) {
    if (!isValidIndex(index, this.totalSeats)) return { ok: false, reason: 'invalid' };
    if (this.isBooked(index)) return { ok: false, reason: 'booked' };

    if (this.selected.includes(index)) {
      // Removing an element with filter().
      this.selected = this.selected.filter(item => item !== index);
      this.sync();
      return { ok: true, action: 'removed' };
    }

    if (this.selected.length >= this.maxSeats) return { ok: false, reason: 'limit' };

    this.selected.push(index); // insertion
    this.sync();
    return { ok: true, action: 'added' };
  }

  clear() {
    this.selected = [];
    this.sync();
  }

  seatLabels(indexes = this.selectedSorted) {
    return indexes.map(index => this.seatName(index));
  }

  /** Seats as [row, col] pairs, ready to save in a booking record. */
  selectedCells() {
    return this.selectedSorted.map(index => indexToCell(index, this.layout.cols));
  }

  /**
   * Find the best run of `size` adjacent available seats.
   * Runs are collected row by row, scored by distance from the middle of the
   * room, and copied with slice().
   */
  bestBlock(size = 2) {
    if (!Number.isInteger(size) || size < 1 || size > this.maxSeats) return [];

    const runs = [];
    this.grid.forEach((row, rowIndex) => {
      let run = [];
      const flush = () => {
        if (run.length >= size) runs.push(run.slice());
        run = [];
      };
      row.forEach((state, colIndex) => {
        if (state === AVAILABLE) run.push(cellToIndex(rowIndex, colIndex, this.layout.cols));
        else flush();
      });
      flush();
    });

    if (!runs.length) return [];

    const middleCol = (this.layout.cols - 1) / 2;
    const middleRow = (this.layout.rows - 1) / 2;
    const scored = runs
      .map(run => {
        const startRow = Math.floor(run[0] / this.layout.cols);
        const startCol = run[0] % this.layout.cols;
        const endCol = run[run.length - 1] % this.layout.cols;
        const score =
          Math.abs((startCol + endCol) / 2 - middleCol) + Math.abs(startRow - middleRow) * 0.6;
        return { run, score };
      })
      .sort((a, b) => a.score - b.score);

    const best = scored[0].run;
    const offset = Math.floor((best.length - size) / 2);
    return best.slice(offset, offset + size);
  }

  /** Pick up to `count` seats automatically. Returns the chosen indexes. */
  autoPick(count = 2) {
    let block = this.bestBlock(count);
    if (!block.length && count > 1) block = this.bestBlock(1);
    if (!block.length) return [];
    this.selected = block.slice();
    this.sync();
    return block;
  }

  /** Counts for the array inspector. */
  stats() {
    return {
      total: this.totalSeats,
      available: this.availableCount,
      booked: this.bookedCount,
      selected: this.selected.length,
      totalPrice: this.subtotal
    };
  }
}
