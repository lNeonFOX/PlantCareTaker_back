export const PLANT_FIELDS = [
  'name', 'species', 'waterEveryDays', 'lastWatered', 'location', 'needsDirectSun',
];
const TEXT_LIMITS = { name: 100, species: 100, location: 60 };
const DAY_MS = 24 * 60 * 60 * 1000;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function isValidDateString(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// partial = true (PATCH): only validate fields that were sent.
export function validatePlantData(data, { partial = false } = {}) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });
  const check = (field) => !partial || Object.hasOwn(data, field);

  for (const [field, max] of Object.entries(TEXT_LIMITS)) {
    if (!check(field)) continue;
    const value = data[field];
    if (typeof value !== 'string') add(field, `${cap(field)} is required and must be a string`);
    else if (value.trim() === '') add(field, `${cap(field)} must not be empty`);
    else if (value.trim().length > max) add(field, `${cap(field)} must be at most ${max} characters`);
  }

  if (check('waterEveryDays')) {
    const v = data.waterEveryDays;
    if (!Number.isInteger(v) || v < 1 || v > 365) {
      add('waterEveryDays', 'WaterEveryDays must be a whole number from 1 to 365');
    }
  }

  if (check('lastWatered')) {
    const v = data.lastWatered;
    if (typeof v !== 'string' || !isValidDateString(v)) {
      add('lastWatered', 'LastWatered must be a valid date in YYYY-MM-DD format');
    } else if (Date.parse(`${v}T00:00:00Z`) > Date.now() + DAY_MS) {
      add('lastWatered', 'LastWatered cannot be in the future');
    }
  }

  if (check('needsDirectSun') && typeof data.needsDirectSun !== 'boolean') {
    add('needsDirectSun', 'NeedsDirectSun is required and must be true or false');
  }

  return errors;
}
