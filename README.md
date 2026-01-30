# Hyperdrive Simultaneous Crons

## Setup

1. **Set Hyperdrive ID** in `wrangler.jsonc`:

   ```jsonc
   "hyperdrive": [
     {
       "id": "<your-hyperdrive-id>",
       "binding": "HYPERDRIVE",
       ...
     }
   ]
   ```

2. **Create `.env`** from the example:

   ```bash
   cp .env.example .env
   ```

3. **Update `.env`** with your Neon connection string:

   ```dotenv
   DATABASE_URL=postgres://neon_db:password@your-neon-host.neon.tech/your_database?sslmode=require
   ```

   > Use `neon_db` as the role for running migrations and seeds.

4. **Push schema and seed the database**:
   ```bash
   bun run push
   bun run seed
   ```

### Local Development

1. **Start PostgreSQL** with Docker:

   ```bash
   docker compose up -d
   ```

2. **Create `.env`** from the example:

   ```bash
   cp .env.example .env
   ```

   The default local connection string is already configured:

   ```dotenv
   DATABASE_URL=postgres://user:password@localhost:5432/hyperdrive_simultaneous_crons
   ```

3. **Push schema and seed the database**:

   ```bash
   bun run push
   bun run seed
   ```

4. **Start the development server**:
   ```bash
   bun run dev
   ```

## Scripts

| Command            | Description                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `bun run dev`      | Start local development server with `--test-scheduled` flag to test cron triggers                                       |
| `bun run deploy`   | Deploy the worker to Cloudflare                                                                                         |
| `bun run generate` | Generate Drizzle migration files from schema changes                                                                    |
| `bun run push`     | Push schema directly to the database (no migrations)                                                                    |
| `bun run migrate`  | Run pending migrations against the database                                                                             |
| `bun run seed`     | Seed the database with sample data. Accepts optional args: `bun run seed [orgCount] [storageCount]` (defaults: 50, 200) |
