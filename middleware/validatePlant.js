import { PLANT_FIELDS, validatePlantData } from '../validators/plant.rules.js';
import { ValidationError } from '../utils/errors.js';

function sanitize(body) {
  const clean = {};
  for (const field of PLANT_FIELDS) {
    if (!Object.hasOwn(body, field)) continue;
    clean[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
  }
  return clean;
}

// validatePlantBody()                -> POST, PUT (all fields required)
// validatePlantBody({ partial: true }) -> PATCH (only sent fields are checked)
export function validatePlantBody({ partial = false } = {}) {
  return (req, res, next) => {
    const body = req.body;
    if (body === undefined || body === null || typeof body !== 'object' || Array.isArray(body)) {
      return next(new ValidationError([{ field: 'body', message: 'Request body must be a JSON object' }]));
    }

    const errors = [];
    if (Object.hasOwn(body, 'id')) {
      errors.push({ field: 'id', message: 'ID is protected and cannot be set or changed' });
    }
    for (const key of Object.keys(body)) {
      if (key !== 'id' && !PLANT_FIELDS.includes(key)) {
        errors.push({ field: key, message: `Unknown field "${key}"` });
      }
    }
    if (partial && Object.keys(body).length === 0) {
      errors.push({ field: 'body', message: 'Provide at least one field to update' });
    }
    errors.push(...validatePlantData(body, { partial }));

    if (errors.length > 0) return next(new ValidationError(errors));
    req.body = sanitize(body);
    next();
  };
}
