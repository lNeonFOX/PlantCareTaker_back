const API_URL = '/api/plants';

const form = document.getElementById('plant-form');
const formError = document.getElementById('form-error');
const filter = document.getElementById('filter');
const list = document.getElementById('plant-list');
const listStatus = document.getElementById('list-status');
const locationSelect = document.getElementById('location-select');
const locationNew = document.getElementById('location-new');

const NEW_LOCATION = '__new__';

const knownLocations = new Map();

//API

async function request(url, options) {
  const response = await fetch(url, options);
  let data = null;
  try {
    data = await response.json();
  } catch {
    // body was not JSON
  }
  if (!response.ok) {
    throw new Error(data?.error ?? `Request failed with status ${response.status}`);
  }
  return data;
}

function fetchPlants(location) {
  const query = location ? `?location=${encodeURIComponent(location)}` : '';
  return request(API_URL + query);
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

function renderPlants(plants) {
  list.replaceChildren();

  if (plants.length === 0) {
    listStatus.textContent = filter.value
      ? `No plants in "${filter.value}" yet.`
      : 'No plants yet. Add your first one on the left.';
    return;
  }
  listStatus.textContent = `${plants.length} plant${plants.length === 1 ? '' : 's'}`;

  const sorted = plants
    .map((plant) => ({ plant, info: wateringInfo(plant) }))
    .sort((a, b) => a.info.days - b.info.days);

  for (const { plant, info } of sorted) {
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
    const deleteButton = el('button', 'delete-btn', 'Delete');
    deleteButton.type = 'button';
    deleteButton.setAttribute('aria-label', `Delete ${plant.name}`);
    deleteButton.addEventListener('click', () => deletePlant(plant));

    const wateredButton = el('button', 'watered-btn', 'Watered');
    wateredButton.type = 'button';
    wateredButton.setAttribute('aria-label', `Mark ${plant.name} as watered today`);
    wateredButton.addEventListener('click', () => markWatered(plant, wateredButton));

    const actions = el('div', 'actions');
    actions.append(wateredButton, deleteButton);

    when.append(el('p', 'label', info.label), el('p', 'date', info.nextDate), actions);

    item.append(main, when);
    list.append(item);
  }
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

function syncLocations(plants) {
  knownLocations.clear();
  plants.forEach((plant) => rememberLocation(plant.location));
  renderLocationOptions();
}

function rememberLocation(name) {
  if (typeof name !== 'string' || name.trim() === '') return;
  const key = name.toLowerCase();
  if (!knownLocations.has(key)) knownLocations.set(key, name);
}

//actions

async function loadPlants() {
  try {
    renderPlants(await fetchPlants(filter.value));
  } catch (err) {
    listStatus.textContent = `Could not load plants: ${err.message}`;
  }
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
    await loadPlants(); // the list is sorted again, the plant moves down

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
    syncLocations(await fetchPlants(''));
    await loadPlants();
  } catch (err) {
    listStatus.textContent = `Could not delete plant: ${err.message}`;
  }
}

async function init() {
  try {
    const all = await fetchPlants('');
    syncLocations(all);
    renderPlants(all);
  } catch (err) {
    listStatus.textContent = `Could not load plants: ${err.message}`;
  }
}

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

  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const created = await request(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    rememberLocation(created.location);
    if (filter.value && filter.value.toLowerCase() !== created.location.toLowerCase()) {
      filter.value = '';
    }
    renderLocationOptions();
    await loadPlants();
    form.reset();
    toggleNewLocation();
  } catch (err) {
    formError.textContent = err.message;
    formError.hidden = false;
  } finally {
    button.disabled = false;
  }
});

filter.addEventListener('change', loadPlants);

locationSelect.addEventListener('change', () => {
  toggleNewLocation();
  if (!locationNew.hidden) locationNew.focus();
});

init();