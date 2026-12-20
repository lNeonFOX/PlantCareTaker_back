const API_URL = '/api/plants';

const form = document.getElementById('plant-form');
const formError = document.getElementById('form-error');
const filter = document.getElementById('filter');
const list = document.getElementById('plant-list');
const listStatus = document.getElementById('list-status');
const locationSelect = document.getElementById('location-select');
const locationNew = document.getElementById('location-new');

const searchInput = document.getElementById('search');
const sortSelect = document.getElementById('sort');
const orderSelect = document.getElementById('order');
const limitSelect = document.getElementById('limit');
const statsBox = document.getElementById('stats');
const detailsBox = document.getElementById('details');
const prevButton = document.getElementById('prev');
const nextButton = document.getElementById('next');
const pageInfo = document.getElementById('page-info');
const submitButton = document.getElementById('submit-btn');
const cancelEdit = document.getElementById('cancel-edit');
const formTitle = document.getElementById('add-title');

const NEW_LOCATION = '__new__';

const knownLocations = new Map();
let currentPage = 1;
let editingId = null;

//API

async function request(url, options) {
  const response = await fetch(url, options);
  let data = null;
  try {
    data = await response.json();
  } catch {
    // body was not JSON (for example 204 No Content)
  }
  if (!response.ok) {
    const details = Array.isArray(data?.details)
      ? data.details.map((d) => d.message).join('; ')
      : '';
    throw new Error(details || data?.message || data?.error || `Request failed with status ${response.status}`);
  }
  return data;
}

// Query parameters go to the API: filtering, search, sorting and paging happen on the server.
function buildQuery() {
  const params = new URLSearchParams({
    page: currentPage,
    limit: limitSelect.value,
    sort: sortSelect.value,
    order: orderSelect.value,
  });
  if (filter.value) params.set('location', filter.value);
  const search = searchInput.value.trim();
  if (search) params.set('search', search);
  return `?${params}`;
}

//watering math

function wateringInfo(plant) {
  const [year, month, day] = plant.lastWatered.split('-').map(Number);
  const next = new Date(year, month - 1, day + plant.waterEveryDays);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((next - today) / 86400000);

  let label;
  let state;
  if (days < 0) {
    label = `Overdue by ${-days} day${days === -1 ? '' : 's'}`;
    state = 'overdue';
  } else if (days === 0) {
    label = 'Water today';
    state = 'today';
  } else if (days === 1) {
    label = 'Water tomorrow';
    state = 'soon';
  } else {
    label = `Water in ${days} days`;
    state = 'soon';
  }
  return { days, label, state, nextDate: next.toLocaleDateString() };
}

//rendering

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // textContent, never innerHTML
  return node;
}

function renderPlants(plants, pagination) {
  list.replaceChildren();

  if (plants.length === 0) {
    listStatus.textContent =
      filter.value || searchInput.value.trim()
        ? 'No plants match your search.'
        : 'No plants yet. Add your first one on the left.';
    return;
  }
  listStatus.textContent = `${pagination.totalItems} plant${pagination.totalItems === 1 ? '' : 's'} found`;

  for (const plant of plants) {
    const info = wateringInfo(plant);
    const item = el('li', 'plant');
    item.dataset.state = info.state;
    item.dataset.id = plant.id;

    const main = el('div', 'main');
    main.append(el('h3', '', plant.name), el('p', 'species', plant.species));
    const details = el('div', 'details');
    details.append(
      el('span', '', plant.location),
      el('span', '', `Every ${plant.waterEveryDays} days`),
      el('span', '', `Last watered ${plant.lastWatered}`),
      el('span', '', plant.needsDirectSun ? 'Direct sun' : 'Indirect light'),
    );
    main.append(details);

    const when = el('div', 'when');

    const detailsButton = el('button', 'watered-btn', 'Details');
    detailsButton.type = 'button';
    detailsButton.addEventListener('click', () => showDetails(plant.id));

    const editButton = el('button', 'watered-btn', 'Edit');
    editButton.type = 'button';
    editButton.addEventListener('click', () => startEdit(plant));

    const wateredButton = el('button', 'watered-btn', 'Watered');
    wateredButton.type = 'button';
    wateredButton.setAttribute('aria-label', `Mark ${plant.name} as watered today`);
    wateredButton.addEventListener('click', () => markWatered(plant, wateredButton));

    const deleteButton = el('button', 'delete-btn', 'Delete');
    deleteButton.type = 'button';
    deleteButton.setAttribute('aria-label', `Delete ${plant.name}`);
    deleteButton.addEventListener('click', () => deletePlant(plant));

    const actions = el('div', 'actions');
    actions.append(detailsButton, editButton, wateredButton, deleteButton);

    when.append(el('p', 'label', info.label), el('p', 'date', info.nextDate), actions);

    item.append(main, when);
    list.append(item);
  }
}

function renderPagination({ page, totalPages, totalItems }) {
  pageInfo.textContent = totalItems === 0 ? '' : `Page ${page} of ${totalPages}`;
  prevButton.disabled = page <= 1;
  nextButton.disabled = page >= totalPages;
}

function renderLocationOptions() {
  const names = [...knownLocations.values()].sort((a, b) => a.localeCompare(b));

  const filterSelected = filter.value;
  filter.replaceChildren(new Option('All locations', ''));
  for (const name of names) filter.append(new Option(name, name));
  filter.value = names.includes(filterSelected) ? filterSelected : '';

  const formSelected = locationSelect.value;
  locationSelect.replaceChildren(new Option('Choose location', ''));
  for (const name of names) locationSelect.append(new Option(name, name));
  locationSelect.append(new Option('Add new location...', NEW_LOCATION));
  locationSelect.value =
    formSelected === NEW_LOCATION || names.includes(formSelected) ? formSelected : '';
  toggleNewLocation();
}

function toggleNewLocation() {
  const adding = locationSelect.value === NEW_LOCATION;
  locationNew.hidden = !adding;
  if (!adding) locationNew.value = '';
}

function rememberLocation(name) {
  if (typeof name !== 'string' || name.trim() === '') return;
  const key = name.toLowerCase();
  if (!knownLocations.has(key)) knownLocations.set(key, name);
}

//actions

async function loadStats() {
  const stats = await request(`${API_URL}/stats`);
  statsBox.textContent =
    `${stats.total} plants, ${stats.overdue} overdue, ${stats.dueToday} to water today`;
  knownLocations.clear();
  Object.keys(stats.byLocation).forEach(rememberLocation);
  renderLocationOptions();
}

async function loadPlants() {
  listStatus.textContent = 'Loading...';
  try {
    const { data, pagination } = await request(API_URL + buildQuery());
    // e.g. the last item of the last page was deleted: step back to the last page
    if (data.length === 0 && pagination.totalItems > 0 && currentPage > 1) {
      currentPage = pagination.totalPages;
      return loadPlants();
    }
    renderPlants(data, pagination);
    renderPagination(pagination);
    await loadStats();
  } catch (err) {
    listStatus.textContent = `Could not load plants: ${err.message}`;
  }
}

async function showDetails(id) {
  try {
    const plant = await request(`${API_URL}/${encodeURIComponent(id)}`);
    const info = wateringInfo(plant);
    const closeButton = el('button', 'close-btn', 'Close');
    closeButton.type = 'button';
    closeButton.addEventListener('click', () => { detailsBox.hidden = true; });
    detailsBox.replaceChildren(
      el('h3', '', plant.name),
      el('p', 'species', plant.species),
      el('p', '', `Location: ${plant.location}`),
      el('p', '', `Water every ${plant.waterEveryDays} days, last watered ${plant.lastWatered}`),
      el('p', '', `Next watering: ${info.nextDate} (${info.label})`),
      el('p', '', plant.needsDirectSun ? 'Needs direct sun' : 'Indirect light'),
      closeButton,
    );
    detailsBox.hidden = false;
  } catch (err) {
    listStatus.textContent = `Could not load details: ${err.message}`;
  }
}

function startEdit(plant) {
  editingId = plant.id;
  form.elements.name.value = plant.name;
  form.elements.species.value = plant.species;
  form.elements.waterEveryDays.value = plant.waterEveryDays;
  form.elements.lastWatered.value = plant.lastWatered;
  rememberLocation(plant.location);
  renderLocationOptions();
  locationSelect.value = knownLocations.get(plant.location.toLowerCase());
  toggleNewLocation();
  form.elements.needsDirectSun.checked = plant.needsDirectSun;
  formTitle.textContent = 'Edit plant';
  submitButton.textContent = 'Update plant';
  cancelEdit.hidden = false;
  formError.hidden = true;
  form.scrollIntoView({ behavior: 'smooth' });
}

function stopEdit() {
  editingId = null;
  form.reset();
  toggleNewLocation();
  formTitle.textContent = 'Add a plant';
  submitButton.textContent = 'Save plant';
  cancelEdit.hidden = true;
}

// Today's date in the user's local time, as YYYY-MM-DD (toISOString would use UTC).
function todayString() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Water drops fall on the row and a few leaves rise from it.
function playWaterAnimation(row) {
  row.classList.add('just-watered');

  for (let i = 0; i < 10; i++) {
    const drop = el('span', 'drop');
    drop.style.left = `${5 + Math.random() * 90}%`;
    drop.style.animationDelay = `${Math.random() * 0.4}s`;
    row.append(drop);
  }
  for (let i = 0; i < 5; i++) {
    const leaf = el('span', 'leaf');
    leaf.style.left = `${10 + Math.random() * 80}%`;
    leaf.style.animationDelay = `${0.3 + Math.random() * 0.4}s`;
    row.append(leaf);
  }

  setTimeout(() => {
    row.classList.remove('just-watered');
    row.querySelectorAll('.drop, .leaf').forEach((node) => node.remove());
  }, 1800);
}

async function markWatered(plant, button) {
  button.disabled = true;
  try {
    await request(`${API_URL}/${encodeURIComponent(plant.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lastWatered: todayString() }),
    });
    await loadPlants(); // the list is sorted again by the server

    const row = [...list.children].find((item) => item.dataset.id === plant.id);
    if (row) {
      row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      playWaterAnimation(row);
    }
  } catch (err) {
    listStatus.textContent = `Could not update plant: ${err.message}`;
    button.disabled = false;
  }
}

async function deletePlant(plant) {
  if (!confirm(`Delete "${plant.name}"?`)) return;

  try {
    await request(`${API_URL}/${encodeURIComponent(plant.id)}`, { method: 'DELETE' });
    if (editingId === plant.id) stopEdit();
    detailsBox.hidden = true;
    await loadPlants();
  } catch (err) {
    listStatus.textContent = `Could not delete plant: ${err.message}`;
  }
}

//events

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  formError.hidden = true;

  const values = new FormData(form);
  const waterEvery = values.get('waterEveryDays');
  const payload = {
    name: values.get('name'),
    species: values.get('species'),
    waterEveryDays: waterEvery === '' ? null : Number(waterEvery),
    lastWatered: values.get('lastWatered'),
    location: locationSelect.value === NEW_LOCATION ? locationNew.value : locationSelect.value,
    needsDirectSun: form.elements.needsDirectSun.checked,
  };

  submitButton.disabled = true;
  try {
    const url = editingId ? `${API_URL}/${encodeURIComponent(editingId)}` : API_URL;
    await request(url, {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    stopEdit();
    await loadPlants();
  } catch (err) {
    formError.textContent = err.message;
    formError.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
});

cancelEdit.addEventListener('click', stopEdit);

// Any control change resets to page 1 and reloads from the API.
let searchTimer;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { currentPage = 1; loadPlants(); }, 300);
});
for (const control of [filter, sortSelect, orderSelect, limitSelect]) {
  control.addEventListener('change', () => { currentPage = 1; loadPlants(); });
}
prevButton.addEventListener('click', () => { currentPage--; loadPlants(); });
nextButton.addEventListener('click', () => { currentPage++; loadPlants(); });

locationSelect.addEventListener('change', () => {
  toggleNewLocation();
  if (!locationNew.hidden) locationNew.focus();
});

loadPlants();
