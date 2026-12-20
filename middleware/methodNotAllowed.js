import { HttpError } from '../utils/errors.js';

export const methodNotAllowed = (allowed) => (req, res, next) => {
  res.set('Allow', allowed);
  next(new HttpError(405, `Method ${req.method} is not allowed here. Allowed: ${allowed}`));
};
