import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HttpError } from '../utils/errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function notFound(req, res, next) {
  if (req.originalUrl.startsWith('/api')) {
    return next(new HttpError(404, `Route ${req.method} ${req.originalUrl} does not exist`));
  }
  res.status(404).sendFile(path.join(__dirname, '..', 'public', '404.html'));
}
