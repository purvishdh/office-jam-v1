# JukeboxDuo — Complete Project Documentation

## What Is This?

**JukeboxDuo** is a collaborative music queue web app. Users create "rooms", share a link, and everyone in the room can search YouTube, add tracks to a shared queue, and listen together. It's built as a lightweight internal tool — no external auth services, just a local SQLite database.

---

## Installation

### Prerequisites

- Node.js 18+
- npm

### Steps

```bash
# 1. Clone or download the project
cd my-app

# 2. Install dependencies
npm install

# 3. Generate the Prisma client
npx prisma generate

# 4. Create the SQLite database
npx prisma db push

# 5. Create environment file
cp .env.example .env.local   # or create manually (see below)

# 6. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

Create a `.env.local` file in the project root:

```env
# YouTube Data API v3 key — used for searching tracks in rooms
NEXT_PUBLIC_YOUTUBE_API_KEY=your_youtube_api_key_here
```

**How to get a YouTube API key:**
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project → Enable "YouTube Data API v3"
3. Create an API key under Credentials

> Without a YouTube API key, search falls back to demo results (two hardcoded lofi tracks).

---

## Folder Structure

```
my-app/
├── prisma/
│   └── schema.prisma          # Database schema (User, Room, Track, QueueItem, Participant, Activity)
├── dev.db                     # SQLite database file (auto-created by prisma db push)
├── src/
│   ├── middleware.ts           # Route protection — validates JWT on protected pages
│   ├── app/
│   │   ├── layout.tsx          # Root HTML layout, fonts
│   │   ├── globals.css         # Global styles (TailwindCSS v4 imports)
│   │   ├── page.tsx            # Landing page (hero, features, how it works)
│   │   ├── dashboard/
│   │   │   └── page.tsx        # Protected: room list, create room, recent activity
│   │   ├── room/
│   │   │   └── [roomId]/
│   │   │       └── page.tsx    # Protected: YouTube player, queue, search
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx  # Login form
│   │   │   └── signup/page.tsx # Signup form
│   │   └── api/
│   │       ├── auth/
│   │       │   ├── login/route.ts    # POST — authenticate user, set cookie
│   │       │   ├── signup/route.ts   # POST — register user, set cookie
│   │       │   ├── me/route.ts       # GET  — verify token, return user
│   │       │   └── logout/route.ts   # POST — clear auth cookie
│   │       └── rooms/
│   │           ├── route.ts          # GET (list rooms) / POST (create room)
│   │           ├── [id]/route.ts     # GET (room detail) / POST (join/leave/play) / DELETE
│   │           ├── track/route.ts    # POST — add track to queue
│   │           ├── queue/route.ts    # PUT (reorder) / DELETE (remove item)
│   │           └── activities/route.ts # GET — recent global activity feed
│   └── lib/
│       ├── prisma.ts           # Prisma client singleton (SQLite adapter)
│       ├── auth.ts             # Zustand auth store + useAuth() hook
│       └── actions.ts          # Server actions: getUserRooms, createRoom, deleteRoom, joinRoom, etc.
├── package.json
├── next.config.ts
├── tsconfig.json
└── postcss.config.mjs
```

---

## How It Works — A to Z

### 1. Landing Page (`/`)

Static marketing page. Has a "Get Started" CTA that links to `/signup` and a "Explore Rooms" button. No database calls.

---

### 2. Authentication (`/login`, `/signup`)

**Signup flow:**
1. User submits username + password (email optional)
2. `POST /api/auth/signup` — hashes password with bcrypt (10 rounds), creates `User` record, signs a JWT (7-day expiry), sets it as an httpOnly cookie `auth-token`
3. Client stores user + token in Zustand (persisted to localStorage)
4. Redirect to `/dashboard`

**Login flow:**
1. User submits username + password
2. `POST /api/auth/login` — verifies bcrypt hash, issues JWT, sets cookie
3. Same as above

**Session validation:**
- `src/middleware.ts` runs on every non-static request
- On protected routes: reads `auth-token` cookie, calls `jwt.verify()`. Invalid token → redirect to `/login`
- On login/signup pages: if already has a valid token → redirect to `/dashboard`

---

### 3. Dashboard (`/dashboard`)

Protected page. On load:
1. Calls `checkAuth()` → hits `GET /api/auth/me` to revalidate the cookie token
2. Parallel fetches: `GET /api/rooms?userId={id}` (user's rooms) and `GET /api/rooms/activities` (global feed)

**Create Room:**
- `POST /api/rooms` with `{ userId, name, isPublic }`
- Creates DB record, auto-redirects to the new room page

**Delete Room:**
- `DELETE /api/rooms/{id}?userId={id}`
- Ownership check in server action, cascades to all participants, queue items, activities

---

### 4. Room Page (`/room/[roomId]`)

Protected page. The core experience.

**On load:**
1. Validates auth via `checkAuth()`
2. Fetches `GET /api/rooms/{roomId}` — returns room metadata, current track, and the full queue

**YouTube Search:**
- Calls YouTube Data API v3 directly from the browser (`NEXT_PUBLIC_YOUTUBE_API_KEY`)
- Results are mapped to `{ videoId, title, artist, thumbnail, duration }`
- Falls back to two demo tracks if API key is missing or quota exceeded

**Add to Queue:**
- `POST /api/rooms/track` with track data + `roomId` + `userId`
- Upserts `Track` record (unique by `videoId`), appends `QueueItem` at next position
- Logs `add_track` activity

**Play a Track:**
- `POST /api/rooms/{id}` with `{ action: 'play', trackId }`
- Updates `Room.currentTrackId` in DB
- Renders a hidden `<iframe>` pointing to `youtube.com/embed/{videoId}?autoplay=1`

**Play Next:**
- Takes `queue[0]`, calls play, reloads room data

**Remove from Queue:**
- `DELETE /api/rooms/queue?id={queueItemId}&roomId={roomId}`

**Join / Leave Room:**
- Join: `POST /api/rooms/{id}` with `{ action: 'join' }` — creates `Participant` record, logs activity
- Leave: `POST /api/rooms/{id}` with `{ action: 'leave' }` — deletes `Participant`, logs activity, redirects to `/dashboard`

---

### 5. API Routes

| Method | Route | Purpose |
|--------|-------|---------|
| `GET` | `/api/auth/me` | Verify JWT, return current user |
| `POST` | `/api/auth/login` | Authenticate user |
| `POST` | `/api/auth/signup` | Register user |
| `POST` | `/api/auth/logout` | Clear auth cookie |
| `GET` | `/api/rooms?userId=` | Get user's rooms |
| `GET` | `/api/rooms?public=true` | Get public rooms (max 20) |
| `POST` | `/api/rooms` | Create room |
| `GET` | `/api/rooms/{id}` | Get room + queue + participants |
| `POST` | `/api/rooms/{id}` | Room actions: join / leave / play |
| `DELETE` | `/api/rooms/{id}?userId=` | Delete room (owner only) |
| `POST` | `/api/rooms/track` | Add/upsert track, append to queue |
| `PUT` | `/api/rooms/queue` | Reorder queue item positions |
| `DELETE` | `/api/rooms/queue?id=&roomId=` | Remove queue item |
| `GET` | `/api/rooms/activities` | Global activity feed (last 20) |

---

### 6. Database Schema

All data lives in `dev.db` (SQLite). Managed by Prisma ORM.

```
User
  id (cuid), username (unique), email (unique, optional), password (bcrypt hash)
  → owns many Rooms
  → has many Participants, QueueItems, Activities

Room
  id (cuid), name, description, isPublic, isFocusMode, maxParticipants (default 10)
  ownerId → User
  currentTrackId → Track (nullable, what's playing now)
  → has many Participants, QueueItems, Activities

Track
  id (cuid), videoId (unique — YouTube video ID), title, artist, thumbnail, duration
  → referenced by many QueueItems and Rooms (as currentTrack)

Participant
  userId + roomId (unique together) — join table
  isPlaying, lastSeen

QueueItem
  trackId, roomId, addedBy (userId), position
  [roomId, position] is unique — enforces ordering

Activity
  type: "join" | "leave" | "add_track" | "play" | "pause"
  message (track title for add_track), metadata (JSON string)
  userId, roomId
```

---

### 7. State Management

**`useAuth()` / `useAuthStore`** (`src/lib/auth.ts`)

Zustand store persisted to localStorage under key `auth-storage`.

```ts
{
  user: User | null
  token: string | null
  isAuthenticated: boolean
  login(user, token)   // set state + localStorage
  logout()             // clear state + localStorage
  setUser(user)        // update user without changing token
}
```

`useAuth()` wraps the store and adds:
- `checkAuth()` — hits `/api/auth/me`, updates user or calls logout if token expired
- `logout()` — calls `/api/auth/logout` (clears cookie) then clears store

---

### 8. Server Actions (`src/lib/actions.ts`)

`'use server'` functions that run on the server and call Prisma directly. Used by API routes.

- `getUserRooms(userId)` — rooms where `ownerId === userId`, includes participant count, currentTrack
- `createRoom(userId, data)` — creates Room record
- `deleteRoom(roomId, userId)` — ownership check then delete (cascades)
- `getPublicRooms()` — top 20 public rooms by `createdAt desc`
- `joinRoom(roomId, userId)` — capacity check, creates Participant, logs activity
- `getRoomActivities(roomId, limit)` — activity log with user details

---

### 9. Prisma Client (`src/lib/prisma.ts`)

Singleton pattern to avoid connection exhaustion in development (Next.js hot reload creates new module instances).

```ts
const adapter = new PrismaBetterSqlite3({ url: 'dev.db' });
export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });
```

The SQLite file path `dev.db` is relative to the project root.

---

### 10. Middleware (`src/middleware.ts`)

Runs on every request except `_next/static`, `_next/image`, and static files.

```
/               → public (pass through)
/login          → public (redirect to /dashboard if already authed)
/signup         → public (redirect to /dashboard if already authed)
/api/*          → skip (API routes handle their own auth)
everything else → protected (verify JWT cookie or redirect to /login)
```

---

## Development Commands

```bash
npm run dev      # Start dev server (http://localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # ESLint check

npx prisma generate   # Regenerate Prisma client after schema changes
npx prisma db push    # Apply schema to dev.db (no migration files)
npx prisma studio     # Open Prisma Studio GUI to browse database
```

---

## Key Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| `next` | 16.1.6 | Framework |
| `react` | 19.2.3 | UI library |
| `@prisma/client` | 7.4.2 | Database ORM |
| `@prisma/adapter-better-sqlite3` | 7.4.2 | SQLite adapter for Prisma |
| `zustand` | 5.0.11 | Client state management |
| `jsonwebtoken` | 9.0.3 | JWT signing/verification |
| `bcryptjs` | 3.0.3 | Password hashing |
| `socket.io` | 4.8.3 | WebSocket (installed, not yet wired up) |
| `lucide-react` | 0.575.0 | Icon library |
| `tailwindcss` | 4.x | Utility CSS |
