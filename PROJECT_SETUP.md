Quick Start Commands:
View your data: npx prisma studio
Generate Prisma Client: npx prisma generate
Create migration: npx prisma migrate dev --name <name>
Seed database: pnpm run seed
Start dev server: pnpm dev

# Project Setup & Documentation

This document provides a comprehensive guide to setting up, installing, and running the **my-app** project.

## 🚀 Project Overview

**my-app** is a modern web application built with a high-performance stack:

- **Framework**: [Next.js](https://nextjs.org/) (App Router)
- **Database**: [Prisma](https://www.prisma.io/) with [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- **Real-time**: [Socket.io](https://socket.io/) (Server and Client)
- **State Management**: [Zustand](https://github.com/pmndrs/zustand)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Package Manager**: [pnpm](https://pnpm.io/)

---

## 🛠 Prerequisites

Ensure you have the following installed on your machine:

- **Node.js**: v20 or higher
- **pnpm**: Version 8 or higher
- **Git**: For version control

---

## 📥 Installation

Follow these steps to get the project running locally:

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd my-app
   ```

2. **Install dependencies**:
   ```bash
   pnpm install
   ```

---

## ⚙️ Environment Configuration

The project requires several environment variables to function correctly. Create a `.env` file in the root directory and add the following:

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `DATABASE_URL` | Prisma connection URL (SQLite) | `file:./dev.db` |
| `JWT_SECRET` | Secret key for JWT authentication | `your-secret-key` |
| `NEXT_PUBLIC_YOUTUBE_API_KEY` | Google API key for YouTube search | *Required for search* |
| `NODE_ENV` | Environment mode | `development` |

> [!NOTE]
> The project uses `better-sqlite3` which defaults to `dev.db` in the root if no URL is provided in the adapter initialization.

---

## 🗄 Database Setup (Prisma)

The project uses Prisma for database management. Run the following commands to initialize the database:

1. **Generate Prisma Client**:
   ```bash
   pnpm prisma generate
   ```

2. **Push Schema to Database** (for development):
   ```bash
   pnpm prisma db push
   ```

Alternatively, if there are existing migrations:
```bash
pnpm prisma migrate dev
```

---

## 🏃 Getting Started

Start the development server:

```bash
pnpm run dev
```

The application will be available at [http://localhost:3000](http://localhost:3000).

---

## 📜 Available Scripts

| Script | Command | Description |
| :--- | :--- | :--- |
| `dev` | `next dev` | Starts the development server with hot-reloading |
| `build` | `next build` | Compiles the application for production |
| `start` | `next start` | Runs the compiled production server |
| `lint` | `eslint` | Performs linting checks on the codebase |

---

## 📂 Project Structure

- `src/app/`: Next.js App Router pages and API routes.
- `src/lib/`: Core utilities (Prisma client, Auth store, etc.).
- `prisma/`: Prisma schema and migration files.
- `public/`: Static assets.

---

## 🔐 Authentication

The project implements a custom authentication system:
- **JWT**: Tokens are stored in an `auth-token` cookie (httpOnly).
- **Zustand**: User state is persisted in local storage via `auth-storage`.
- **Bcrypt**: Passwords are hashed before being stored in the database.

---

## 🎵 Real-time Features

Real-time functionality is powered by **Socket.io**. It is used for room-based interactions, track synchronization, and activity logging.
