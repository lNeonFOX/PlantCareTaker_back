import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, '..', 'data', 'plants.json');

async function writeAll(plants) {
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(plants, null, 2) + '\n', 'utf-8');
}

async function readAll() {
  let raw;
  try {
    raw = await readFile(DATA_FILE, 'utf-8');
  } catch (err) {
    if (err.code === 'ENOENT') {
      await writeAll([]);
      return [];
    }
    throw err;
  }

  try {
    const plants = JSON.parse(raw);
    if (!Array.isArray(plants)) throw new Error('not an array');
    return plants;
  } catch {
    throw new Error(`Data file ${DATA_FILE} contains invalid JSON`);
  }
}

// Serializes write operations so two requests cannot overwrite each other.
let queue = Promise.resolve();
function withLock(task) {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

export function findAll() {
  return readAll();
}

export async function findById(id) {
  const plants = await readAll();
  return plants.find((p) => p.id === id) ?? null;
}

export function insert(plant) {
  return withLock(async () => {
    const plants = await readAll();
    plants.push(plant);
    await writeAll(plants);
    return plant;
  });
}

export function replaceById(id, plant) {
  return withLock(async () => {
    const plants = await readAll();
    const index = plants.findIndex((p) => p.id === id);
    if (index === -1) return null;
    plants[index] = plant;
    await writeAll(plants);
    return plant;
  });
}

export function deleteById(id) {
  return withLock(async () => {
    const plants = await readAll();
    const index = plants.findIndex((p) => p.id === id);
    if (index === -1) return false;
    plants.splice(index, 1);
    await writeAll(plants);
    return true;
  });
}
