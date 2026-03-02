# Prisma Setup Guide for Office Jam v2

This guide provides step-by-step instructions for setting up and working with Prisma in this project.

## 📋 Table of Contents

1. [Initial Setup](#initial-setup)
2. [Database Configuration](#database-configuration)
3. [Schema Management](#schema-management)
4. [Migration Workflow](#migration-workflow)
5. [Seeding the Database](#seeding-the-database)
6. [Prisma Client Usage](#prisma-client-usage)
7. [Common Commands](#common-commands)
8. [Troubleshooting](#troubleshooting)

---

## 🚀 Initial Setup

### Prerequisites

Ensure you have the following installed:
- Node.js (v18 or higher)
- pnpm (package manager)

### Step 1: Install Dependencies

```bash
pnpm install
```

This will install all required dependencies including:
- `prisma` - Prisma CLI
- `@prisma/client` - Prisma Client for database queries
- `@prisma/adapter-better-sqlite3` - SQLite adapter for Prisma

---

## 🗄️ Database Configuration

This project uses **SQLite** as the database provider for development.

### Step 1: Understand the Database File

The database file is located at:
```
dev.db
```

This file is created automatically when you run migrations.

### Step 2: Database URL (Optional)

For SQLite, we're using a simple file-based database. The configuration is in:
- **Schema**: [prisma/schema.prisma](prisma/schema.prisma)
- **Client**: [src/lib/prisma.ts](src/lib/prisma.ts)

If you want to use a different database (PostgreSQL, MySQL, etc.), update the `datasource` block in `prisma/schema.prisma`:

```prisma
datasource db {
  provider = "postgresql"  // or "mysql", "mongodb", etc.
  url      = env("DATABASE_URL")
}
```

Then create a `.env` file in the root directory:

```bash
DATABASE_URL="postgresql://user:password@localhost:5432/office_jam"
```

---

## 📐 Schema Management

The Prisma schema is located at [prisma/schema.prisma](prisma/schema.prisma).

### Current Data Models

The schema includes the following models:

1. **User** - User accounts
2. **Room** - Music rooms/sessions
3. **Track** - Music tracks (YouTube videos)
4. **Participant** - Users participating in rooms
5. **QueueItem** - Tracks in the room queue
6. **Activity** - Activity logs (join, leave, add track, etc.)

### Step 1: Viewing the Schema

```bash
# Open the schema file
code prisma/schema.prisma
```

### Step 2: Modifying the Schema

When you need to add or modify models:

1. Edit [prisma/schema.prisma](prisma/schema.prisma)
2. Add/modify your model definitions
3. Run the migration command (see Migration Workflow section)

**Example**: Adding a new field to the User model:

```prisma
model User {
  id        String   @id
  username  String   @unique
  avatar    String?
  email     String?  @unique  // New field
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  // ... rest of the model
}
```

---

## 🔄 Migration Workflow

Migrations track changes to your database schema over time.

### Step 1: Create a Migration (Development)

After modifying your schema, create a migration:

```bash
npx prisma migrate dev --name descriptive_migration_name
```

**Example migration names:**
- `add_email_to_users`
- `create_comments_table`
- `add_room_settings`

This command will:
1. Create a new migration file in `prisma/migrations/`
2. Apply the migration to your database
3. Regenerate the Prisma Client

### Step 2: Apply Migrations (Production)

For production or when pulling changes from git:

```bash
npx prisma migrate deploy
```

This applies all pending migrations without prompting.

### Step 3: Generate Prisma Client

After schema changes, regenerate the client:

```bash
npx prisma generate
```

This updates the TypeScript types and query functions based on your schema.

### Step 4: Reset Database (Development Only)

⚠️ **Warning**: This deletes all data!

```bash
npx prisma migrate reset
```

This will:
1. Drop the database
2. Recreate it
3. Apply all migrations
4. Run seed scripts

---

## 🌱 Seeding the Database

Seed data is defined in [prisma/seed.ts](prisma/seed.ts).

### Step 1: Understanding the Seed File

The current seed creates a default guest user:

```typescript
await prisma.user.upsert({
  where: { id: 'guest' },
  update: {},
  create: {
    id: 'guest',
    username: 'guest',
  },
});
```

### Step 2: Run the Seed Script

```bash
pnpm run seed
```

Or using Prisma directly:

```bash
npx prisma db seed
```

### Step 3: Adding More Seed Data

Edit [prisma/seed.ts](prisma/seed.ts) to add more initial data:

```typescript
async function main() {
  // Create users
  const user1 = await prisma.user.upsert({
    where: { id: 'user1' },
    update: {},
    create: {
      id: 'user1',
      username: 'john_doe',
      avatar: 'https://avatar.example.com/john.png',
    },
  });

  // Create a room
  const room = await prisma.room.create({
    data: {
      name: 'Chill Vibes',
      description: 'Relaxing music room',
      ownerId: user1.id,
    },
  });

  console.log('Database seeded successfully!');
}
```

---

## 💻 Prisma Client Usage

The Prisma Client is configured in [src/lib/prisma.ts](src/lib/prisma.ts).

### Step 1: Import the Prisma Client

```typescript
import { prisma } from '@/lib/prisma';
```

### Step 2: Basic CRUD Operations

#### Create

```typescript
// Create a new user
const newUser = await prisma.user.create({
  data: {
    id: 'user123',
    username: 'alice',
    avatar: 'https://example.com/avatar.png',
  },
});

// Create a room with relations
const newRoom = await prisma.room.create({
  data: {
    name: 'Jazz Lounge',
    description: 'Smooth jazz all day',
    ownerId: 'user123',
  },
});
```

#### Read

```typescript
// Find a single user
const user = await prisma.user.findUnique({
  where: { id: 'user123' },
});

// Find many rooms
const rooms = await prisma.room.findMany({
  where: { isPublic: true },
  include: {
    owner: true,
    participants: true,
  },
});

// Find with pagination
const paginatedRooms = await prisma.room.findMany({
  skip: 0,
  take: 10,
  orderBy: { createdAt: 'desc' },
});
```

#### Update

```typescript
// Update a user
const updatedUser = await prisma.user.update({
  where: { id: 'user123' },
  data: { username: 'alice_updated' },
});

// Update many
await prisma.room.updateMany({
  where: { ownerId: 'user123' },
  data: { isPublic: false },
});
```

#### Delete

```typescript
// Delete a user
await prisma.user.delete({
  where: { id: 'user123' },
});

// Delete many
await prisma.queueItem.deleteMany({
  where: { roomId: 'room123' },
});
```

### Step 3: Working with Relations

```typescript
// Create room with participants
const room = await prisma.room.create({
  data: {
    name: 'Party Room',
    ownerId: 'user1',
    participants: {
      create: [
        { userId: 'user1' },
        { userId: 'user2' },
      ],
    },
  },
  include: {
    participants: {
      include: { user: true },
    },
  },
});

// Add track to queue
const queueItem = await prisma.queueItem.create({
  data: {
    roomId: 'room123',
    trackId: 'track456',
    addedBy: 'user123',
    position: 1,
  },
});
```

### Step 4: Advanced Queries

```typescript
// Aggregation
const roomCount = await prisma.room.count({
  where: { isPublic: true },
});

// Transactions
await prisma.$transaction([
  prisma.user.create({ data: { id: 'u1', username: 'user1' } }),
  prisma.room.create({ data: { name: 'Room 1', ownerId: 'u1' } }),
]);

// Raw queries (if needed)
const result = await prisma.$queryRaw`
  SELECT * FROM users WHERE username LIKE ${'%john%'}
`;
```

---

## 🛠️ Common Commands

### Development Workflow

```bash
# Start development server
pnpm dev

# Format schema
npx prisma format

# Validate schema
npx prisma validate

# View database in Prisma Studio
npx prisma studio
```

### Database Management

```bash
# Create and apply migration
npx prisma migrate dev --name your_migration_name

# Apply pending migrations
npx prisma migrate deploy

# Reset database (DELETES ALL DATA)
npx prisma migrate reset

# Generate Prisma Client
npx prisma generate

# Seed database
pnpm run seed
```

### Prisma Studio

Launch the visual database editor:

```bash
npx prisma studio
```

This opens a web interface at `http://localhost:5555` where you can:
- View all data
- Add/edit/delete records
- Test queries

---

## 🔧 Troubleshooting

### Issue: "Prisma Client not generated"

**Solution:**
```bash
npx prisma generate
```

### Issue: "Database connection error"

**Solution:**
1. Check your database file path
2. Ensure SQLite permissions are correct
3. For other databases, verify DATABASE_URL in `.env`

### Issue: "Migration conflicts"

**Solution:**
```bash
# Reset migrations (development only)
npx prisma migrate reset

# Or resolve manually
npx prisma migrate resolve --applied "migration_name"
```

### Issue: "Type errors after schema changes"

**Solution:**
```bash
# Regenerate client and restart TypeScript server
npx prisma generate
# In VS Code: Cmd/Ctrl + Shift + P > "TypeScript: Restart TS Server"
```

### Issue: "Slow queries"

**Solution:**
1. Add indexes to your schema:
```prisma
model User {
  username String @unique
  email    String
  
  @@index([email])
}
```

2. Use `select` to fetch only needed fields:
```typescript
const users = await prisma.user.findMany({
  select: { id: true, username: true },
});
```

### Issue: "Database locked (SQLite)"

**Solution:**
- Close all connections to the database
- Restart your development server
- Check for other processes accessing `dev.db`

---

## 📚 Additional Resources

- [Prisma Documentation](https://www.prisma.io/docs)
- [Prisma Schema Reference](https://www.prisma.io/docs/reference/api-reference/prisma-schema-reference)
- [Prisma Client API Reference](https://www.prisma.io/docs/reference/api-reference/prisma-client-reference)
- [Prisma Best Practices](https://www.prisma.io/docs/guides/performance-and-optimization)

---

## 🎯 Quick Start Checklist

- [ ] Install dependencies: `pnpm install`
- [ ] Review schema: `code prisma/schema.prisma`
- [ ] Create initial migration: `npx prisma migrate dev --name init`
- [ ] Seed database: `pnpm run seed`
- [ ] Open Prisma Studio: `npx prisma studio`
- [ ] Start development: `pnpm dev`

---

## 📝 Notes

- **SQLite** is used for development. For production, consider PostgreSQL or MySQL.
- Always commit migration files to git: `prisma/migrations/`
- Never commit sensitive data in seed files
- Use transactions for operations that must succeed/fail together
- The Prisma Client is cached in development to improve performance

---

**Last Updated:** March 2, 2026
