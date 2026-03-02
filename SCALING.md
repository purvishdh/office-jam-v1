# JukeboxDuo — Scaling Guide

This document describes how to evolve JukeboxDuo from a lightweight local tool into a production-grade system.

---

## Current Architecture (Baseline)

```
Browser → Next.js (App Router) → SQLite (dev.db)
                              → YouTube API (client-side search)
                              → Socket.IO (installed, not wired)
```

Single-process, single-file database. Suitable for 1–5 concurrent users on one machine.

---

## Phase 1 — Production-Ready Single Server

**Goal:** Deploy reliably, survive restarts, handle ~50 concurrent users.

### 1.1 Replace SQLite with PostgreSQL

SQLite has no concurrent write support. Switch to PostgreSQL.

```prisma
// prisma/schema.prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

```env
DATABASE_URL=postgresql://user:password@localhost:5432/jukeboxduo
```

Remove `@prisma/adapter-better-sqlite3` and its import in `src/lib/prisma.ts`:

```ts
// src/lib/prisma.ts (simplified)
export const prisma = globalForPrisma.prisma ?? new PrismaClient();
```

Run migrations instead of `db push`:

```bash
npx prisma migrate dev --name init
```

### 1.2 Wire Up Socket.IO for Real-Time Sync

Currently, room state only updates when a user manually refreshes or an action completes. Socket.IO is already installed — add a custom server to emit events.

**Create `server.ts` (Node.js custom server):**

```ts
import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { Server } from 'socket.io';

const app = next({ dev: process.env.NODE_ENV !== 'production' });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    handle(req, res, parse(req.url!, true));
  });

  const io = new Server(httpServer);

  io.on('connection', (socket) => {
    socket.on('join-room', (roomId: string) => {
      socket.join(roomId);
    });
    socket.on('leave-room', (roomId: string) => {
      socket.leave(roomId);
    });
  });

  // Export io for use in API routes
  (global as any).io = io;

  httpServer.listen(3000);
});
```

**Emit from API routes** (e.g., when a track is added):

```ts
// In /api/rooms/track/route.ts, after creating queue item:
const io = (global as any).io;
if (io) {
  io.to(roomId).emit('queue-updated', { roomId });
}
```

**Listen in the room page:**

```ts
useEffect(() => {
  const socket = io();
  socket.emit('join-room', roomId);
  socket.on('queue-updated', () => loadRoom());
  socket.on('track-changed', () => loadRoom());
  return () => { socket.disconnect(); };
}, [roomId]);
```

### 1.3 Move YouTube Search Server-Side

The current implementation exposes `NEXT_PUBLIC_YOUTUBE_API_KEY` to the browser (visible in devtools, easily scraped). Move search to an API route.

```ts
// src/app/api/search/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q');
  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=10&q=${encodeURIComponent(q!)}&type=video&key=${process.env.YOUTUBE_API_KEY}`
  );
  const data = await res.json();
  return NextResponse.json(data);
}
```

Change `.env.local`:

```diff
- NEXT_PUBLIC_YOUTUBE_API_KEY=...
+ YOUTUBE_API_KEY=...
```

### 1.4 Environment Variables for Production

```env
DATABASE_URL=postgresql://...
YOUTUBE_API_KEY=...
NODE_ENV=production
```

---

## Phase 2 — Multi-User Scalability

**Goal:** Handle hundreds of concurrent rooms, multiple server instances.

### 2.1 Add Redis for Socket.IO Pub/Sub

When running multiple Node.js processes or containers, each Socket.IO server only knows about its own connected clients. Use the Redis adapter to broadcast across instances.

```bash
npm install @socket.io/redis-adapter ioredis
```

```ts
import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';

const pubClient = new Redis(process.env.REDIS_URL!);
const subClient = pubClient.duplicate();
io.adapter(createAdapter(pubClient, subClient));
```

### 2.2 Database Connection Pooling

With multiple app instances hitting PostgreSQL:

```bash
npm install @prisma/adapter-pg pg
```

Or use PgBouncer as a connection pooler in front of PostgreSQL.

```ts
// src/lib/prisma.ts
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
const adapter = new PrismaPg(pool);
export const prisma = new PrismaClient({ adapter });
```

### 2.3 Extract the Socket.IO Server

In a horizontally scaled setup, the Socket.IO custom server doesn't fit Next.js's serverless model. Options:

**Option A — Dedicated WebSocket microservice:**

```
Browser → Next.js API (stateless, on Vercel or containers)
        → WebSocket Server (Node.js, separate process/container)
        → Redis (shared pub/sub)
        → PostgreSQL
```

**Option B — Use a managed real-time service** (drop Socket.IO entirely):

- [Pusher](https://pusher.com/) / [Ably](https://ably.com/) — trigger events from API routes via HTTP
- [Supabase Realtime](https://supabase.com/realtime) — if migrating to Supabase

This approach keeps Next.js stateless and deployable to Vercel/Cloudflare.

### 2.4 Caching

Add Redis caching for expensive or frequent queries:

```ts
// Cache public rooms list (changes infrequently)
const cached = await redis.get('public-rooms');
if (cached) return JSON.parse(cached);

const rooms = await getPublicRooms();
await redis.setex('public-rooms', 30, JSON.stringify(rooms)); // 30s TTL
return rooms;
```

Invalidate on room create/delete.

---

## Phase 3 — Feature Scaling

### 3.1 Synchronized Playback

The current player is not synchronized — each user controls their own YouTube iframe independently. To sync:

1. Store `currentTrackStartedAt` (timestamp) on the Room model
2. When a user joins, calculate `seek = (now - startedAt)` in seconds
3. Use YouTube IFrame API to seek to that position: `player.seekTo(seek)`
4. Emit `play`, `pause`, `seek` events via Socket.IO so all clients stay in sync

Schema addition:

```prisma
model Room {
  // ...
  currentTrackStartedAt DateTime?
  isPlaying             Boolean   @default(false)
}
```

### 3.2 Queue Position Handling

Current `position` field on `QueueItem` has a unique constraint on `[roomId, position]`. Reordering requires updating multiple rows atomically. As queue size grows, wrap reorder operations in a Prisma transaction:

```ts
await prisma.$transaction(
  updates.map(({ id, position }) =>
    prisma.queueItem.update({ where: { id }, data: { position } })
  )
);
```

### 3.3 Paginate Activity Feed

`GET /api/rooms/activities` currently returns the last 20 global activities. Add cursor-based pagination for room-specific feeds:

```ts
const activities = await prisma.activity.findMany({
  where: { roomId },
  take: 20,
  skip: cursor ? 1 : 0,
  cursor: cursor ? { id: cursor } : undefined,
  orderBy: { createdAt: 'desc' }
});
```

---

## Phase 4 — Infrastructure

### 4.1 Containerization

```dockerfile
# Dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
RUN npx prisma generate
RUN npm run build
EXPOSE 3000
CMD ["node", "server.js"]
```

```yaml
# docker-compose.yml
services:
  app:
    build: .
    ports: ["3000:3000"]
    environment:
      DATABASE_URL: postgresql://postgres:postgres@db:5432/jukeboxduo
      REDIS_URL: redis://redis:6379
    depends_on: [db, redis]
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: jukeboxduo
      POSTGRES_PASSWORD: postgres
    volumes: [pgdata:/var/lib/postgresql/data]
  redis:
    image: redis:7-alpine

volumes:
  pgdata:
```

### 4.2 Deployment Options

| Option | Complexity | Best For |
|--------|-----------|----------|
| Single VPS (DigitalOcean, Hetzner) | Low | Internal teams, <100 users |
| Docker Compose on VPS | Low-Medium | Self-hosted, easy upgrades |
| Railway / Render | Low | Managed Postgres + Redis, zero ops |
| Vercel + Supabase | Medium | Serverless, global CDN (requires dropping Socket.IO custom server) |
| Kubernetes | High | Large scale, many rooms, multi-region |

### 4.3 Database Backups

For PostgreSQL:

```bash
# Daily backup cron
pg_dump $DATABASE_URL | gzip > backup-$(date +%Y%m%d).sql.gz
```

For the current SQLite setup, periodically copy `dev.db`.

---

## Scaling Checklist

- [ ] Replace SQLite → PostgreSQL
- [ ] Move YouTube search server-side (hide API key)
- [ ] Wire up Socket.IO for real-time queue/play sync
- [ ] Add Redis adapter for multi-instance Socket.IO
- [ ] Add synchronized playback (seekTo on join)
- [ ] Paginate activity feeds
- [ ] Cache public rooms list
- [ ] Containerize with Docker
- [ ] Set up database connection pooling
- [ ] Configure database backups
