# Postgres Graph – Development Database

This repository now includes a Docker Compose setup for running a local PostgreSQL instance for development and testing.

## Prerequisites
- Docker Desktop (or Docker Engine + Docker Compose v2)

## Quick start
- Start Postgres in the background:
  - macOS/Linux: `docker compose up -d`
  - Windows (older Docker): `docker-compose up -d`

- Check container health and logs:
  - `docker ps` (look for `healthy` status)
  - `docker logs -f postgres_graph_db`

- Stop and remove containers (keeps data volume):
  - `docker compose down`

- Stop/remove containers and delete volume data:
  - `docker compose down -v`

## Connection details
- Host: `localhost`
- Port: `5432`
- Database: `postgres_graph`
- User: `postgres`
- Password: `postgres`

Connection string examples:
- Postgres URI: `postgresql://postgres:postgres@localhost:5432/postgres_graph`
- psql: `psql postgresql://postgres:postgres@localhost:5432/postgres_graph`

## Configuration
Defaults are defined in `docker-compose.yml`. You can override at runtime:

- Example (change DB name):
  - `POSTGRES_DB=mydb docker compose up -d`

- Example (use a different port):
  - `DB_PORT=5433 docker compose up -d` then change the ports section accordingly or run:
  - `docker compose run --service-ports postgres`

If you prefer using an `.env` file, Docker Compose automatically loads variables from a `.env` in the project root. Define variables like `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` there and remove/adjust the corresponding values in `docker-compose.yml` if needed.

## Data persistence
A named volume `db_data` is used to persist the database files across container restarts and `up/down` cycles.

## Notes
- The service uses the official `postgres:16` image and includes a healthcheck.
- Restart policy is `unless-stopped`.


---

## Graph modeling and init scripts

This setup includes automatic initialization scripts to model a simple property graph on first startup of a fresh data volume.

- Location: `./initdb/*.sql`
- How it runs: The directory is mounted into the container at `/docker-entrypoint-initdb.d` and the official `postgres` image runs all `*.sql` files alphabetically during initial database creation.
- Important: These scripts only run when the data directory is empty. To re-run them, remove the volume data:
  - `docker compose down -v` (DELETES data) and then `docker compose up -d`

### Schema overview
- Schema: `graph`
- Tables:
  - `graph.node_labels`
    - `label VARCHAR(100) PRIMARY KEY` – domain of allowed node labels. Add here before inserting nodes of a new label.
  - `graph.edge_types`
    - `type VARCHAR(100) PRIMARY KEY` – domain of allowed edge types. Add here before inserting edges of a new type.
  - `graph.nodes`
    - `id BIGSERIAL PRIMARY KEY`
    - `label VARCHAR(100)` – node label (FK to `node_labels(label)`); default 'node'
    - `internal_id VARCHAR(150)` – optional external/integration identifier (designed to hold up to 100 chars of label + ':' + up to 50-char id)
    - `tags JSONB` – array of objects (empty by default), each tag is `{ key: string, value: string }`
    - `properties JSONB` – attributes stored as a DynamoDB-like map per field: `{ field: { type: string, value: any } }`
    - Indexes: BTREE on `internal_id`, GIN on `properties`, GIN on `tags`, functional index on `(properties->'name'->>'value')`}
  - `graph.edges`
    - `id BIGSERIAL PRIMARY KEY`
    - `source_node_internal_id VARCHAR(150) REFERENCES graph.nodes(internal_id) ON DELETE CASCADE` – source node internal_id
    - `destiny_node_internal_id VARCHAR(150) REFERENCES graph.nodes(internal_id) ON DELETE CASCADE` – destination node internal_id
    - `type VARCHAR(100)` – relationship type label (FK to `edge_types(type)`)
    - `internal_id VARCHAR(150)` – optional external/integration identifier for the edge (same composition: up to 100-char type + ':' + up to 50-char id)
    - `tags JSONB` – array of objects (empty by default), each tag is `{ key: string, value: string }`
    - `properties JSONB` – attributes stored as a DynamoDB-like map per field: `{ field: { type: string, value: any } }`
    - Constraints: `CHECK (source_node_internal_id <> destiny_node_internal_id)`, unique `(source_node_internal_id, destiny_node_internal_id, type)` to avoid duplicates
    - Indexes: BTREE on `internal_id`, on `source_node_internal_id`, `destiny_node_internal_id`, `type`, and GIN on `properties` and `tags`
- Views:
  - `graph.v_neighbors(from_internal_id, to_internal_id, type)`
  - `graph.v_degrees(id, out_degree, in_degree, total_degree)` – here `id` equals `nodes.internal_id`

### Seed data
The `02_seed.sql` script inserts a minimal sample graph:
- Nodes: Alice (Person), Bob (Person), Acme Corp (Company)
- Edges: Alice KNOWS Bob; Alice WORKS_AT Acme; Bob WORKS_AT Acme

### Try it out
Once the container is healthy, connect and run sample queries:

- Count nodes and edges:
  - `psql postgresql://postgres:postgres@localhost:5432/postgres_graph -c "SET search_path TO graph; SELECT count(*) AS nodes FROM nodes; SELECT count(*) AS edges FROM edges;"`

- Find Alice's neighbors:
  - `psql postgresql://postgres:postgres@localhost:5432/postgres_graph -c "SET search_path TO graph; SELECT e.type, n2.internal_id AS neighbor_internal_id, n2.properties->'name'->>'value' AS neighbor_name FROM edges e JOIN nodes n1 ON n1.internal_id = e.source_node_internal_id JOIN nodes n2 ON n2.internal_id = e.destiny_node_internal_id WHERE n1.properties->'name'->>'value' = 'Alice';"`

- Degrees per node:
  - `psql postgresql://postgres:postgres@localhost:5432/postgres_graph -c "SET search_path TO graph; SELECT * FROM v_degrees ORDER BY total_degree DESC;"`

---

## Python ORM mapping (SQLAlchemy)
This repo includes SQLAlchemy 2.0 ORM models for the graph schema in `models.py` and simple DB helpers in `db.py`.

- Driver: `psycopg` (PostgreSQL) via `postgresql+psycopg` dialect.
- Default connection: `postgresql+psycopg://postgres:postgres@localhost:5432/postgres_graph` (matches docker-compose).

### Install dependencies
If you use pip:
- `pip install -e .`

If you use uv (recommended):
- `uv pip install -e .` or `uv sync`

### Run a quick ORM demo
- Ensure the database is up: `docker compose up -d` and healthy.
- Run: `python main.py`
- Expected output (with seed data): something like
  - `Nodes: 3, Edges: 3`
  - `Alice internal_id: person:alice`
  - `- KNOWS -> person:bob`
  - `- WORKS_AT -> company:acme`
  - Plus console messages showing insert, update, and delete examples for a temporary node and edge.

### CRUD examples (Python)
Below are minimal insert, update, and delete examples using the SQLAlchemy ORM models in `models.py`. See `main.py` for a runnable version that creates and cleans up temporary records.

- Insert a node

```py
from datetime import datetime, timezone
from db import make_engine, session_scope
from models import Node

with session_scope(make_engine()) as s:
    node = Node(
        label="Person",
        internal_id="person:carol",
        tags=[{"key": "dept", "value": "R&D"}],
        properties={
            "name": {"type": "string", "value": "Carol"},
            "age": {"type": "number", "value": 28},
        },
        created_at=datetime.now(timezone.utc),
    )
    s.add(node)
    # session_scope will commit on successful exit
```

- Update a node

```py
from sqlalchemy import select
from db import make_engine, session_scope
from models import Node

with session_scope(make_engine()) as s:
    node = s.scalar(select(Node).where(Node.internal_id == "person:carol"))
    if node:
        node.properties["age"]["value"] = 29
        node.properties["nickname"] = {"type": "string", "value": "C"}
```

- Delete a node

```py
from sqlalchemy import select
from db import make_engine, session_scope
from models import Node

with session_scope(make_engine()) as s:
    node = s.scalar(select(Node).where(Node.internal_id == "person:carol"))
    if node:
        s.delete(node)
```

- Insert/update/delete an edge (ensuring type exists)

```py
from datetime import datetime, timezone
from sqlalchemy import select
from db import make_engine, session_scope
from models import Edge, EdgeType, Node

with session_scope(make_engine()) as s:
    # Make sure the row in graph.edge_types exists
    if s.get(EdgeType, "MENTORS") is None:
        s.add(EdgeType(type="MENTORS"))

    alice_id = s.scalar(select(Node.internal_id).where(Node.properties["name"]["value"].astext == "Alice"))
    bob_id = s.scalar(select(Node.internal_id).where(Node.properties["name"]["value"].astext == "Bob"))

    edge = Edge(
        source_node_internal_id=alice_id,
        destiny_node_internal_id=bob_id,
        type="MENTORS",
        properties={"since": {"type": "number", "value": 2024}},
        tags=[],
        created_at=datetime.now(timezone.utc),
    )
    s.add(edge)

    # Update
    edge.properties["notes"] = {"type": "string", "value": "met at conference"}

    # Delete
    s.delete(edge)
```

### Notes on the mapping
- Tables mapped: `graph.node_labels`, `graph.edge_types`, `graph.nodes`, `graph.edges`.
- JSONB columns: `properties` and `tags` are mapped as JSONB. You can filter using SQLAlchemy JSON operators, e.g. `Node.properties["name"].astext["value"].astext == "Alice"`.
- Relationships: Convenience relationships are provided (e.g., `Edge.source_node`), marked `viewonly=True` because edges reference nodes by `internal_id` rather than PK.
- Indexes and constraints are mirrored in the ORM definitions for reference; the database remains the source of truth and is created by the SQL init scripts.


## Should we partition nodes by label?

Short answer: Usually no for this schema; prefer indexes. Partitioning by label can help in very large datasets with label-skewed workloads, but it requires non-trivial schema changes and operational overhead. If you’re not hitting multi‑hundred‑million row scale with clear, label‑pinned access patterns, stick with normal tables plus good indexes.

### Why partitioning by label is tricky here
Our edges reference nodes by `internal_id`:
- Edges: `source_node_internal_id` and `destiny_node_internal_id` → FK to `nodes(internal_id)`
- Nodes: `UNIQUE (internal_id)`

In PostgreSQL, if you make `nodes` a partitioned table (e.g., `PARTITION BY LIST (label)`), you cannot enforce a global `UNIQUE (internal_id)` across partitions unless the unique constraint includes the partition key (`label`). That means to partition by `label` you would need to change the logical key to `(label, internal_id)` and also change edges to store and reference the label as part of the foreign key. That’s a wide‑ranging change.

### When partitioning by label helps
- You have very large tables (hundreds of millions+ nodes) and most queries are label‑specific (e.g., only `Person` or only `Company`).
- You want operational wins like faster bulk maintenance (vacuum/analyze), easier archiving/detaching entire labels, or parallelizing maintenance per label.

### When it doesn’t help (or hurts)
- Moderate data sizes where GIN/BTREE indexes already give good performance.
- Queries frequently span many labels.
- You need a globally unique `internal_id` without propagating label everywhere (FKs, APIs, queries).

### Safer alternatives before partitioning
- Indexes: keep `nodes_internal_id_idx`, `nodes_gin_props`, `nodes_tags_gin`, and consider a BTREE index on `(label)` or partial indexes per label if useful.
- Clustering: `CLUSTER nodes USING <index>` (offline) or `pg_repack` to improve locality.
- BRIN on time: if data is time‑ordered, add `BRIN` on `created_at` for time‑range scans.
- Materialized views or per‑label views for frequent label‑specific analytics.

### If you still want partitioning by label
Be aware this is not applied by default in this repo. It requires schema changes not compatible with the current FK design. High‑level steps:
1) Change node key to include label
- Make `internal_id` NOT NULL.
- Ensure uniqueness across partitions with a composite key: `UNIQUE (label, internal_id)` or even `PRIMARY KEY (label, internal_id)`.

2) Propagate key to edges
- Add columns on edges: `source_label TEXT NOT NULL`, `destiny_label TEXT NOT NULL`.
- Change FKs to reference the composite key:
  - `FOREIGN KEY (source_label, source_node_internal_id) REFERENCES nodes(label, internal_id)`
  - `FOREIGN KEY (destiny_label, destiny_node_internal_id) REFERENCES nodes(label, internal_id)`
- Update unique/other indexes to include the new label columns as needed.

3) Convert nodes to partitioned table (DDL sketch)
- Parent table:
  - `CREATE TABLE graph.nodes ( ... ) PARTITION BY LIST (label);`
- Partitions per label (example):
  - `CREATE TABLE graph.nodes_person PARTITION OF graph.nodes FOR VALUES IN ('Person');`
  - `CREATE TABLE graph.nodes_company PARTITION OF graph.nodes FOR VALUES IN ('Company');`
- Create appropriate indexes on each partition (Postgres won’t auto‑create per‑partition indexes for older versions; in v15+ you can create a partitioned index on the parent with `CREATE INDEX ... ON ONLY` or regular `CREATE INDEX` on parent to propagate).

4) Consider partition management
- New labels require creating matching partitions.
- Plan for default partition if labels are dynamic: `FOR VALUES IN (...)` doesn’t support expressions, but you can create a catch‑all `DEFAULT` partition.

### Example DDL (illustrative, do not run against this repo as‑is)
This snippet shows the idea; adapting it requires the composite FK changes described above:

```sql
-- Parent
CREATE TABLE graph.nodes (
  id BIGSERIAL PRIMARY KEY,
  label TEXT NOT NULL,
  internal_id VARCHAR(50) NOT NULL,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT nodes_unique_label_internal_id UNIQUE (label, internal_id)
) PARTITION BY LIST (label);

-- Example partitions
CREATE TABLE graph.nodes_person PARTITION OF graph.nodes FOR VALUES IN ('Person');
CREATE TABLE graph.nodes_company PARTITION OF graph.nodes FOR VALUES IN ('Company');

-- Partitioned indexes (v15+ allows this form)
CREATE INDEX nodes_props_gin ON graph.nodes USING GIN (properties);
CREATE INDEX nodes_tags_gin ON graph.nodes USING GIN (tags);
```

### Recommendation
- Start with the current non‑partitioned schema and proper indexes. Measure. If you find label‑pinned hotspots and data sizes justify it, we can help you migrate to the composite‑key partitioned design outlined above.

If you want us to implement the partitioned variant in this repository, please confirm and we’ll prepare a migration (breaking change) with the composite keys, updated FKs, and seed/scripts adjusted accordingly.


## Optimistic locking
We added optimistic concurrency control to nodes and edges using a numeric version column.

- Database: columns `graph.nodes.version` and `graph.edges.version` (INTEGER NOT NULL DEFAULT 1).
- Behavior: ORMs use the version column to detect lost updates. On each successful UPDATE, the version is incremented.
- Migration: init scripts only run on a fresh volume. To apply schema changes on an existing setup, run `docker compose down -v` (DELETES data) and then `docker compose up -d`.

### Python (SQLAlchemy)
- The Node and Edge models now define a `version` column and set ORM mapper args for optimistic locking.
- When you load a row and then call `session.commit()` after modifications, SQLAlchemy will include the original version in the UPDATE and increment it atomically.
- If another transaction updated the same row in between, the UPDATE will affect 0 rows and SQLAlchemy raises `sqlalchemy.orm.exc.StaleDataError`.
- Handle this by catching the exception and retrying the transaction if appropriate.

Example pattern:
```py
from sqlalchemy.orm.exc import StaleDataError

try:
    with session_scope(make_engine()) as s:
        node = s.get(Node, some_id)
        node.properties["nickname"] = {"type":"string","value":"Ace"}
        # commit triggers version check
except StaleDataError:
    # reload and retry, or surface a 409 Conflict in an API
    pass
```

### TypeScript (TypeORM)
- The Node and Edge entities now include `@VersionColumn()` named `version`.
- TypeORM automatically includes the current version in UPDATEs and bumps the version on success.
- On conflict, it throws `OptimisticLockVersionMismatchError`. Catch and retry as needed.

Example pattern:
```ts
import { OptimisticLockVersionMismatchError } from 'typeorm';

try {
  const repo = dataSource.getRepository(Node);
  const node = await repo.findOneByOrFail({ internalId: 'person:alice' });
  node.properties.nickname = { type: 'string', value: 'Ace' };
  await repo.save(node); // will increment version
} catch (e) {
  if (e instanceof OptimisticLockVersionMismatchError) {
    // reload and retry, or surface HTTP 409
  }
}
```
