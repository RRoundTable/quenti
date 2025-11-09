# @quenti/drizzle

Drizzle ORM configuration for Turso (libSQL) database.

## Setup

### 1. Create Turso Database

```bash
# Install Turso CLI
curl -sSfL https://get.tur.so/install.sh | bash

# Login to Turso
turso auth login

# Create a new database
turso db create quenti

# Get database URL
turso db show quenti --url

# Create auth token
turso db tokens create quenti
```

### 2. Environment Variables

Add these to your `.env` file:

```bash
DATABASE_URL="libsql://[your-database-url].turso.io"
TURSO_AUTH_TOKEN="[your-auth-token]"
```

### 3. Push Schema to Database

```bash
cd packages/drizzle
bun db:push
```

Or generate migration files first:

```bash
cd packages/drizzle
bun db:generate
```

## Available Scripts

- `bun db:generate` - Generate migration files from schema
- `bun db:push` - Push schema directly to database (recommended for development)
- `bun db:studio` - Open Drizzle Studio to browse database

## Schema

The schema is defined in `schema.ts` and includes:

- **NextAuth Tables**: User, Account, Session, VerificationToken
- **Organization Tables**: Organization, OrganizationDomain, OrganizationMembership, PendingOrganizationInvite, WhitelistedEmail
- **Study Set Tables**: Term, Container, StudiableTerm, Submission
- **Additional Tables**: (see schema.ts for full list)

## Migration from MySQL/Prisma

This package has been migrated from MySQL (via Prisma) to Turso (libSQL) using Drizzle ORM.

Key changes:
- MySQL → SQLite dialect
- `@planetscale/database` → `@libsql/client`
- PlanetScale → Turso
- Prisma → Drizzle ORM (for runtime queries)

## Notes

- Turso is SQLite-compatible, but runs as a distributed database
- Use `db:push` during development for quick schema updates
- Use `db:generate` + migrations for production deployments
- The database client is configured in `index.ts`

