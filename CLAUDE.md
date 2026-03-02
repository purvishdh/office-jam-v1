# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Environment Setup

Create `.env.local` with:
- `NEXT_PUBLIC_YOUTUBE_API_KEY` - YouTube Data API key for track search (optional; falls back to demo results)

### Database

SQLite via Prisma ORM. After schema changes:
```
npx prisma generate    # Regenerate Prisma client
npx prisma db push     # Push schema changes to dev.db
npx prisma db seed     # Seed the guest user (required after db push)
```

## Architecture Overview

**JukeboxDuo** is a collaborative music queue app. No login required — all users share a single hardcoded guest identity. Anyone with the URL can access the app directly.

### Stack

- **Next.js 16** with App Router, React 19, TypeScript
- **Database**: SQLite (`dev.db`) with Prisma ORM (`@prisma/adapter-better-sqlite3`)
- **State**: `useAuth()` in `src/lib/auth.ts` returns a hardcoded guest user (no Zustand/localStorage)
- **Real-time**: Socket.IO (installed, not yet fully integrated)
- **Styling**: TailwindCSS v4

### Route Structure

- `src/app/page.tsx` - Landing page
- `src/app/dashboard/` - Room management (open, no auth required)
- `src/app/room/[roomId]/` - Room page with YouTube player and queue
- `src/app/api/rooms/` - Room CRUD, queue management, activity logging
- `src/middleware.ts` - Pass-through (no auth checks)

### Key Files

- `src/lib/auth.ts` - Returns hardcoded `GUEST_USER` (`id: 'guest'`); `useAuth()` always returns `isAuthenticated: true`
- `src/lib/actions.ts` - Server actions for room operations (getUserRooms, createRoom, deleteRoom, joinRoom)
- `src/lib/prisma.ts` - Prisma client singleton
- `prisma/schema.prisma` - Database schema
- `prisma/seed.ts` - Seeds the required guest user row

### Database Models

`User → Room` (owner), `Room → Participant` (many users), `Room → QueueItem → Track`, `Activity` (join/leave/add_track/play/pause events).

All operations use `userId: 'guest'`. The guest user must exist in the DB — run `npx prisma db seed` after setup.

`QueueItem` has a unique constraint on `[roomId, position]`. `Track.videoId` is unique (YouTube video ID).

### API Conventions

Room actions are multiplexed through `POST /api/rooms/[id]` with an `action` field in the body (`join`, `leave`, `play`, `add-track`). Queue mutations use dedicated routes (`/api/rooms/track`, `/api/rooms/queue`).
