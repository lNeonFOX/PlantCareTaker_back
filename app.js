import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import plantsRouter from './routes/plants.routes.js';
import { requestId } from './middleware/requestId.js';
import { logger } from './middleware/logger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(requestId);
app.use(logger);
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/plants', plantsRouter);
app.use(notFound);
app.use(errorHandler);

export default app;
