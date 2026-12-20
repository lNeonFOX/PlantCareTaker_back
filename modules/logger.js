import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.join(__dirname, '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'requests.log');

export function logRequest(req, res, startTime) {
  const duration = Date.now() - startTime;
  const line = `[${new Date().toISOString()}] ${req.method} ${req.url} ${res.statusCode} ${duration}ms`;

  console.log(line);

  mkdir(LOG_DIR, { recursive: true })
    .then(() => appendFile(LOG_FILE, line + '\n'))
    .catch((err) => console.error('Could not write to log file:', err.message));
}
