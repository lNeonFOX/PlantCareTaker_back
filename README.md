# Plant Care Tracker (Assignment 2, Express)

Plant watering tracker built with Express 5, a layered architecture and JSON file storage.

## Run
```
npm install
npm start        # or: npm run dev
```
Open http://localhost:3000 (set `PORT` to change the port).

## Structure
| Path | Responsibility |
|---|---|
| `server.js` | Starts the HTTP server |
| `app.js` | Configures Express, middleware and routes |
| `routes/` | Connects HTTP methods and paths to controllers |
| `controllers/` | Reads the request, sends the response |
| `services/` | Business logic (search, sort, pagination, 409 rule, statistics) |
| `repositories/` | Asynchronous reading and writing of `data/plants.json` |
| `validators/` | Pure validation rules (no Express) |
| `middleware/` | Request id, logger, validation, 404, 405, error handler |
| `public/` | Dashboard (HTML, CSS, fetch-based JS) |

## API
| Method | Endpoint | Status |
|---|---|---|
| GET | `/api/plants` | 200, 400 |
| GET | `/api/plants/stats` | 200 |
| GET | `/api/plants/:id` | 200, 404 |
| POST | `/api/plants` | 201, 400, 409 |
| PUT | `/api/plants/:id` | 200, 400, 404, 409 |
| PATCH | `/api/plants/:id` | 200, 400, 404, 409 |
| DELETE | `/api/plants/:id` | 204, 404 |

Query parameters for `GET /api/plants`: `location`, `sun`, `search`, `sort`
(`name`, `species`, `waterEveryDays`, `lastWatered`, `location`, `nextWatering`),
`order` (`asc`, `desc`), `page`, `limit` (1 to 100).

Business rule (409): the same plant name cannot exist twice in one location.
