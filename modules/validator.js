import { HttpError } from './http-utils.js';

const DAY_MS = 24 * 60 * 60 * 1000;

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

function checkText(body, field, maxLength, errors) {
  const value = body[field];
  if (typeof value !== 'string' || value.trim() === '') {
    errors.push(`"${field}" is required and must be a non-empty string`);
    return null;
  }
  if (value.trim().length > maxLength) {
    errors.push(`"${field}" must be at most ${maxLength} characters`);
    return null;
  }
  return value.trim();
}

export function validatePlant(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }

  const errors = [];

  const name = checkText(body, 'name', 100, errors);
  const species = checkText(body, 'species', 100, errors);
  const location = checkText(body, 'location', 60, errors);

  const { waterEveryDays } = body;
  if (!Number.isInteger(waterEveryDays) || waterEveryDays < 1 || waterEveryDays > 365) {
    errors.push('"waterEveryDays" must be a whole number from 1 to 365');
  }

  const { lastWatered } = body;
  if (typeof lastWatered !== 'string' || !isValidDateString(lastWatered)) {
    errors.push('"lastWatered" must be a valid date in YYYY-MM-DD format');
  } else if (Date.parse(`${lastWatered}T00:00:00Z`) > Date.now() + DAY_MS) {
    errors.push('"lastWatered" cannot be in the future');
  }

  if (typeof body.needsDirectSun !== 'boolean') {
    errors.push('"needsDirectSun" is required and must be true or false');
  }

  if (errors.length > 0) {
    throw new HttpError(400, errors.join('; '));
  }

  return {
    name,
    species,
    waterEveryDays,
    lastWatered,
    location,
    needsDirectSun: body.needsDirectSun,
  };
}

export function validateWatering(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }

  const { lastWatered } = body;
  if (typeof lastWatered !== 'string' || !isValidDateString(lastWatered)) {
    throw new HttpError(400, '"lastWatered" must be a valid date in YYYY-MM-DD format');
  }
  if (Date.parse(`${lastWatered}T00:00:00Z`) > Date.now() + DAY_MS) {
    throw new HttpError(400, '"lastWatered" cannot be in the future');
  }

  return { lastWatered };
}
