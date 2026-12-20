import http from 'node:http';
import { handleRequest } from './modules/router.js';
import { logRequest } from './modules/logger.js';
import { HttpError, sendJson } from './modules/http-utils.js';

const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
  const startTime = Date.now();
  res.on('finish', () => logRequest(req, res, startTime));

  try {
    await handleRequest(req, res);
  } catch (err) {
    if (res.headersSent) {
      res.end();
      return;
    }

    if (err instanceof HttpError) {
      return sendJson(res, err.status, { error: err.message }, err.headers);
    }

    console.error('Unexpected error:', err);
    sendJson(res, 500, { error: 'Internal Server Error' });
  }
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
