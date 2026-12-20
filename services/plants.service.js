import { randomUUID } from 'node:crypto';
import * as repo from '../repositories/plants.repository.js';
import { validatePlantData } from '../validators/plant.rules.js';
import { HttpError, ValidationError } from '../utils/errors.js';

function nextWatering(plant) {
  const date = new Date(`${plant.lastWatered}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + plant.waterEveryDays);
  return date.toISOString().slice(0, 10);
}

async function findOr404(id) {
  const plant = await repo.findById(id);
  if (!plant) throw new HttpError(404, `Plant with ID ${id} does not exist`);
  return plant;
}

// Business rule: the same plant name cannot repeat in one location -> 409.
async function assertNoDuplicate(data, ignoreId) {
  const plants = await repo.findAll();
  const duplicate = plants.some(
    (p) =>
      p.id !== ignoreId &&
      p.name.toLowerCase() === data.name.toLowerCase() &&
      p.location.toLowerCase() === data.location.toLowerCase(),
  );
  if (duplicate) {
    throw new HttpError(409, `Plant "${data.name}" already exists in "${data.location}"`);
  }
}

export async function list({ location, sun, search, sort, order, page, limit }) {
  let items = await repo.findAll();

  if (location) items = items.filter((p) => p.location.toLowerCase() === location.toLowerCase());
  if (sun !== undefined) items = items.filter((p) => p.needsDirectSun === sun);
  if (search) {
    const q = search.toLowerCase();
    items = items.filter(
      (p) => p.name.toLowerCase().includes(q) || p.species.toLowerCase().includes(q),
    );
  }

  const direction = order === 'desc' ? -1 : 1;
  const valueOf = (p) => (sort === 'nextWatering' ? nextWatering(p) : p[sort]);
  items = [...items].sort((a, b) => {
    const x = valueOf(a);
    const y = valueOf(b);
    const result = typeof x === 'string' ? x.localeCompare(y) : x - y;
    // tie-break by name so pages stay stable
    return result !== 0 ? result * direction : a.name.localeCompare(b.name);
  });

  const totalItems = items.length;
  const totalPages = Math.ceil(totalItems / limit);
  const data = items.slice((page - 1) * limit, page * limit);
  return { data, pagination: { page, limit, totalItems, totalPages } };
}

export async function stats() {
  const plants = await repo.findAll();
  const today = new Date().toISOString().slice(0, 10);
  const result = { total: plants.length, overdue: 0, dueToday: 0, byLocation: {} };
  for (const plant of plants) {
    const next = nextWatering(plant);
    if (next < today) result.overdue++;
    else if (next === today) result.dueToday++;
    result.byLocation[plant.location] = (result.byLocation[plant.location] ?? 0) + 1;
  }
  return result;
}

export const getById = findOr404;

export async function create(data) {
  await assertNoDuplicate(data);
  return repo.insert({ id: randomUUID(), ...data });
}

export async function replace(id, data) {
  await findOr404(id);
  await assertNoDuplicate(data, id);
  return repo.replaceById(id, { id, ...data });
}

export async function patch(id, changes) {
  const existing = await findOr404(id);
  const merged = { ...existing, ...changes };
  const errors = validatePlantData(merged); // the final record must stay valid
  if (errors.length > 0) throw new ValidationError(errors);
  await assertNoDuplicate(merged, id);
  return repo.replaceById(id, merged);
}

export async function remove(id) {
  const removed = await repo.deleteById(id);
  if (!removed) throw new HttpError(404, `Plant with ID ${id} does not exist`);
}
