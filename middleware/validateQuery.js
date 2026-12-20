import { ValidationError } from '../utils/errors.js';

export const SORT_FIELDS = ['name', 'species', 'waterEveryDays', 'lastWatered', 'location', 'nextWatering'];

// In Express 5 req.query is read-only, so parsed values go into res.locals.query.
export function validatePlantQuery(req, res, next) {
  const q = req.query;
  const errors = [];

  const single = (name) => {
    const v = q[name];
    if (v === undefined) return undefined;
    if (typeof v !== 'string') {
      errors.push({ field: name, message: `${name} must be a single value` });
      return undefined;
    }
    return v.trim();
  };

  const integer = (name, fallback, min, max) => {
    const v = single(name);
    if (v === undefined || v === '') return fallback;
    const n = Number(v);
    if (!/^\d+$/.test(v) || n < min || n > max) {
      errors.push({ field: name, message: `${name} must be a whole number from ${min} to ${max}` });
      return fallback;
    }
    return n;
  };

  const location = single('location') || undefined;
  const search = single('search') || undefined;

  let sun;
  const sunRaw = single('sun');
  if (sunRaw) {
    if (sunRaw === 'true' || sunRaw === 'false') sun = sunRaw === 'true';
    else errors.push({ field: 'sun', message: 'sun must be "true" or "false"' });
  }

  const sort = single('sort') || 'name';
  if (!SORT_FIELDS.includes(sort)) {
    errors.push({ field: 'sort', message: `sort must be one of: ${SORT_FIELDS.join(', ')}` });
  }

  const order = single('order') || 'asc';
  if (order !== 'asc' && order !== 'desc') {
    errors.push({ field: 'order', message: 'order must be "asc" or "desc"' });
  }

  const page = integer('page', 1, 1, 1_000_000);
  const limit = integer('limit', 10, 1, 100);

  if (errors.length > 0) return next(new ValidationError(errors));
  res.locals.query = { location, sun, search, sort, order, page, limit };
  next();
}
