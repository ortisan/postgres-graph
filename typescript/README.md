TypeScript (Drizzle ORM) for Postgres Graph schema

Overview
- This folder provides a minimal TypeScript example using Drizzle ORM (with node-postgres) for the Postgres graph schema defined in initdb/*.sql.
- It mirrors the same core tables the Python SQLAlchemy mapping covers, focusing on graph.nodes and graph.edges for the demo query.
- The ORM does not attempt to create or migrate the schema. Use docker-compose and the SQL scripts to provision the DB.

Prerequisites
- Node.js 18+ (or 20+ recommended)
- A running Postgres instance from the repo's docker-compose (or your own DATABASE_URL)

Install
- cd typescript
- npm install

Configuration
- The connection reads from either DATABASE_URL or individual variables with these defaults (matching docker-compose):
  - DB_HOST=localhost
  - DB_PORT=5432
  - DB_USER=postgres
  - DB_PASSWORD=postgres
  - DB_NAME=postgres_graph
- You can create a .env file in this folder to override:
  DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres_graph

Build & Run Demo
- Start Postgres if not already running: docker compose up -d
- Seeded sample data will be present on first startup via initdb scripts.
- Build: npm run build
- Run: npm start
- Or run in dev (ts-node): npm run dev

What the demo does
- Connects to the database
- Prints counts of nodes and edges
- Lists neighbors of person:alice with their display names (properties->name.value)
- Demonstrates CRUD with Drizzle (via sql tagged template):
  - Create a temporary node (label=person) with properties.name
  - Read the node back by internal_id
  - Update properties.name and read again
  - Create an edge (type=knows) from person:alice to the temp node, then delete that edge
  - Delete the temporary node

Code layout
- src/db.ts: Creates a pg Client and wraps it with Drizzle.
- src/schema.ts: Drizzle schema for graph.nodes and graph.edges (runtime definitions; no migrations here).
- src/main.ts: Example queries using Drizzle's sql tagged template and the schema objects.

Notes
- Schema management is outside of Drizzle in this example; use the SQL in initdb/ via docker-compose.
- bigint columns are read as strings in JavaScript (configured via Drizzle pg-core mode: 'string').
- JSONB columns are used for tags/properties. Example query extracts properties->'name'->>'value'.
- Joins between edges and nodes use internal_id fields (not numeric PKs) to mirror the graph design.
