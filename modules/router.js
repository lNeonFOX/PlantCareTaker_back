import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getAll, getById, create, update, remove } from './storage.js'; 
import { validatePlant, validateWatering } from './validator.js';
import { HttpError, sendJson, sendHtml } from './http-utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MAX_BODY_BYTES = 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const NOT_FOUND_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Not Found</title></head>
<body><h1>404 - Not Found</h1><p>This page does not exist.</p><a href="/">Back to the tracker</a></body></html>`;



async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf-8');
}

async function readJsonBody(req) {
  const raw = await readBody(req);
  if (raw.trim() === '') throw new HttpError(400, 'Request body is empty');
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Request body is not valid JSON');
  }
}

function methodNotAllowed(req, allowed) {
  return new HttpError(405, `Method ${req.method} is not allowed here. Allowed: ${allowed}`, {
    Allow: allowed,
  });
}



async function handlePlants(req, res, url) {
  if (req.method === 'GET') {
    let plants = await getAll();
    const location = url.searchParams.get('location');
    if (location !== null && location.trim() !== '') {
      const wanted = location.trim().toLowerCase();
      plants = plants.filter((plant) => plant.location.toLowerCase() === wanted);
    }
    return sendJson(res, 200, plants);
  }

  if (req.method === 'POST') {
    const body = await readJsonBody(req);
    const data = validatePlant(body);
    const plant = await create(data);
    return sendJson(res, 201, plant, { Location: `/api/plants/${plant.id}` });
  }

  throw methodNotAllowed(req, 'GET, POST');
}

async function handlePlantById(req, res, id) {
  if (req.method === 'GET') {
    const plant = await getById(id);
    if (!plant) throw new HttpError(404, `Plant with id ${id} not found`);
    return sendJson(res, 200, plant);
  }

    if (req.method === 'PATCH') {
    const body = await readJsonBody(req);
    const changes = validateWatering(body);
    const plant = await update(id, changes);
    if (!plant) throw new HttpError(404, `Plant with id ${id} not found`);
    return sendJson(res, 200, plant);
  }

  if (req.method === 'DELETE') {
    const removed = await remove(id);
    if (!removed) throw new HttpError(404, `Plant with id ${id} not found`);
    res.writeHead(204);
    return res.end();
  }

  throw methodNotAllowed(req, 'GET, PATCH, DELETE');
}

async function handleStatic(req, res, pathname) {
  let filePath;
  try {
    const relative = pathname === '/' ? 'index.html' : decodeURIComponent(pathname);
    filePath = path.join(PUBLIC_DIR, relative);
  } catch {
    return sendHtml(res, 404, NOT_FOUND_PAGE);
  }

  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    return sendHtml(res, 404, NOT_FOUND_PAGE);
  }

  let info;
  try {
    info = await stat(filePath);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return sendHtml(res, 404, NOT_FOUND_PAGE);
    throw err;
  }
  if (!info.isFile()) return sendHtml(res, 404, NOT_FOUND_PAGE);

  if (req.method !== 'GET') throw methodNotAllowed(req, 'GET');

  const content = await readFile(filePath);
  const type = MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': content.length });
  res.end(content);
}


export async function handleRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

  if (pathname === '/api/plants') {
    return handlePlants(req, res, url);
  }

  const byId = pathname.match(/^\/api\/plants\/([^/]+)$/);
  if (byId) {
    let id;
    try {
      id = decodeURIComponent(byId[1]);
    } catch {
      throw new HttpError(400, 'Malformed id in URL');
    }
    return handlePlantById(req, res, id);
  }

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    throw new HttpError(404, `API route ${pathname} not found`);
  }

  return handleStatic(req, res, pathname);
}
