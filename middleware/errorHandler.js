import { STATUS_CODES } from 'node:http';
import { HttpError } from '../utils/errors.js';

// Four arguments are required, otherwise Express does not treat this as an error handler.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = 500;
  let message = 'An unexpected error occurred';
  let details;

  if (err instanceof HttpError) {
    status = err.status;
    message = err.message;
    details = err.details;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  } else {
    console.error(`[${req.id}] Unexpected error:`, err);
  }

  const body = details
    ? { error: message, details, requestId: req.id }
    : { error: STATUS_CODES[status], message, requestId: req.id };
  res.status(status).json(body);
}
