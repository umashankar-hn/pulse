# NestJS WebSocket Notification Service

Real-time per-user notifications with NestJS, Socket.IO, JWT auth, and PostgreSQL.

## Features

- Register / login with JWT
- Persist notifications in Postgres
- REST: create, list, unread count, mark read / read-all
- Live push over Socket.IO namespace `/notifications`
- Single-process now; `emitToUser` is the seam for a Redis adapter later

## Prerequisites

- Node.js 20+
- Local PostgreSQL running on `localhost:5432`

## Setup

Create the local database and role (once):

```bash
createuser -s notification 2>/dev/null || true
psql -d postgres -c "ALTER USER notification WITH PASSWORD 'notification';"
createdb -O notification notification 2>/dev/null || true
```

Then start the app:

```bash
cp .env.example .env
npm install
npm run start:dev
```

`.env` points at local Postgres (`DB_HOST=localhost`, user/db `notification`). Tables are created automatically via TypeORM `synchronize` in development.

Service listens on `http://localhost:3000`. Socket.IO namespace: `/notifications`.

### Frontend (React + Vite + TanStack Query)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/auth` and `/notifications` to the Nest API; Socket.IO connects to `VITE_API_URL` (`http://localhost:3000`).

Optional: `docker compose up -d` if you prefer Postgres in Docker instead of a local install.

## Auth

```bash
# Register
curl -s -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"secret12"}'

# Login
curl -s -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"secret12"}'
```

Response: `{ "accessToken": "<jwt>" }`

Use `Authorization: Bearer <jwt>` on REST routes.

## REST API

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/auth/register` | Create user |
| POST | `/auth/login` | Get JWT |
| POST | `/notifications` | Create + push to `userId` |
| GET | `/notifications` | List current user's notifications (`unreadOnly`, `page`, `limit`) |
| GET | `/notifications/unread-count` | Unread badge count |
| PATCH | `/notifications/:id/read` | Mark one read |
| PATCH | `/notifications/read-all` | Mark all read |

Create example (any authenticated user can target any `userId` in this practice app):

```bash
TOKEN=<jwt>
USER_ID=<alice-uuid>

curl -s -X POST http://localhost:3000/notifications \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"userId\":\"$USER_ID\",\"title\":\"Hello\",\"body\":\"You have a new message\",\"type\":\"info\"}"
```

## Socket.IO client

Connect with the JWT in `auth.token`. On connect the server joins room `user:{userId}` and emits `notification` for new items.

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000/notifications', {
  auth: { token: process.env.TOKEN },
});

socket.on('connect', () => console.log('connected', socket.id));
socket.on('notification', (payload) => console.log('notification', payload));
socket.on('connect_error', (err) => console.error(err.message));
```

## Scale later

This app runs as a single Nest process. When you need multiple instances:

1. Run Redis
2. Install `@socket.io/redis-adapter` and `ioredis`
3. Attach the Redis adapter to the Socket.IO server in bootstrap / gateway init

Keep emitting only through `NotificationsGateway.emitToUser` so rooms stay consistent across nodes.
