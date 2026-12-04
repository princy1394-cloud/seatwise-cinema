/**
 * Catalogue page: search, genre filter and sorting.
 *
 * The three controls map directly onto array operations:
 *   searchMovies()  → filter() + includes()
 *   filterByGenre() → filter()
 *   sortMovies()    → sort() on a copied array
 */

import { GENRES } from './data.js';
import { filterByGenre, listMovies, searchMovies, sortMovies } from './db.js';
import { movieCard } from './components.js';
import { el } from './ui.js';

const grid = document.getElementById('movie-grid');
const count = document.getElementById('movie-count');
const empty = document.getElementById('movie-empty');
const searchInput = document.getElementById('movie-search');
const sortSelect = document.getElementById('movie-sort');
const genreBar = document.getElementById('genre-filter');
const clearButton = document.getElementById('clear-filters');

const params = new URLSearchParams(window.location.search);
const state = {
  query: '',
  genre: GENRES.includes(params.get('genre')) ? params.get('genre') : 'All',
  sort: 'popular'
};

const allMovies = listMovies();

function buildGenreBar() {
  if (!genreBar) return;
  genreBar.replaceChildren();

  const options = ['All', ...GENRES.filter(genre => allMovies.some(movie => movie.genres.includes(genre)))];
  options.forEach(genre => {
    const button = el('button', genre, 'filter-chip');
    button.type = 'button';
    button.dataset.genre = genre;
    button.setAttribute('aria-pressed', String(state.genre === genre));
    button.addEventListener('click', () => {
      state.genre = genre;
      syncUrl();
      render();
    });
    genreBar.append(button);
  });
}

function syncUrl() {
  const next = new URLSearchParams();
  if (state.genre !== 'All') next.set('genre', state.genre);
  if (state.query) next.set('q', state.query);
  const query = next.toString();
  window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
}

function paint() {
  if (!grid) return;

  // 1. search  2. filter  3. sort — each returns a new array.
  const searched = searchMovies(state.query, allMovies);
  const filtered = filterByGenre(state.genre, searched);
  const sorted = sortMovies(filtered, state.sort);

  grid.replaceChildren();
  sorted.forEach(movie => grid.append(movieCard(movie)));

  if (count) {
    count.textContent = `${sorted.length} movie${sorted.length === 1 ? '' : 's'}`;
  }
  if (empty) empty.hidden = sorted.length > 0;
  if (clearButton) clearButton.hidden = !state.query && state.genre === 'All';

  if (genreBar) {
    genreBar.querySelectorAll('.filter-chip').forEach(chip => {
      chip.setAttribute('aria-pressed', String(chip.dataset.genre === state.genre));
    });
  }
}

function render() {
  paint();
}

if (searchInput) {
  if (params.get('q')) {
    state.query = params.get('q');
    searchInput.value = state.query;
  }
  searchInput.addEventListener('input', () => {
    state.query = searchInput.value;
    render();
  });
}

if (sortSelect) {
  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    render();
  });
}

if (clearButton) {
  clearButton.addEventListener('click', () => {
    state.query = '';
    state.genre = 'All';
    if (searchInput) searchInput.value = '';
    syncUrl();
    render();
  });
}

buildGenreBar();
render();
