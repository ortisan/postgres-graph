-- Property Graph schema for PostgreSQL
-- This script is executed automatically by the official postgres image
-- when initializing a brand new data directory (empty volume).

-- Create an isolated schema for the graph objects
CREATE SCHEMA IF NOT EXISTS graph;
SET search_path = graph, public;

-- Domain tables for allowed node labels and edge types
CREATE TABLE IF NOT EXISTS node_labels (
  label VARCHAR(50) PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS edge_types (
  type VARCHAR(50) PRIMARY KEY
);

-- Nodes represent entities. Using BIGSERIAL as a simple, fast PK.
CREATE TABLE IF NOT EXISTS nodes (
  id BIGSERIAL PRIMARY KEY,
  label VARCHAR(50) NOT NULL DEFAULT 'node' REFERENCES node_labels(label),
  internal_id VARCHAR(100),
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT nodes_internal_id_unique UNIQUE (internal_id)
);

-- Edges represent relationships between nodes.
CREATE TABLE IF NOT EXISTS edges (
  id BIGSERIAL PRIMARY KEY,
  source_node_internal_id VARCHAR(100) NOT NULL REFERENCES nodes(internal_id) ON DELETE CASCADE,
  destiny_node_internal_id VARCHAR(100) NOT NULL REFERENCES nodes(internal_id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL REFERENCES edge_types(type),
  internal_id VARCHAR(100),
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  version INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT edges_internal_id_unique UNIQUE (internal_id)
);

-- Optional: prevent duplicate edges of the same type between the same pair
CREATE UNIQUE INDEX IF NOT EXISTS edges_unique_rel ON edges (source_node_internal_id, destiny_node_internal_id, type);

-- Helpful indexes for common access patterns
CREATE INDEX IF NOT EXISTS nodes_gin_props ON nodes USING GIN (properties);
CREATE INDEX IF NOT EXISTS nodes_tags_gin ON nodes USING GIN (tags);
CREATE INDEX IF NOT EXISTS nodes_name_idx ON nodes ((properties->'name'->>'value'));
CREATE INDEX IF NOT EXISTS nodes_internal_id_idx ON nodes (internal_id);
CREATE INDEX IF NOT EXISTS edges_source_node_internal_id_idx ON edges (source_node_internal_id);
CREATE INDEX IF NOT EXISTS edges_destiny_node_internal_id_idx ON edges (destiny_node_internal_id);
CREATE INDEX IF NOT EXISTS edges_type_idx ON edges (type);
CREATE INDEX IF NOT EXISTS edges_internal_id_idx ON edges (internal_id);
CREATE INDEX IF NOT EXISTS edges_gin_props ON edges USING GIN (properties);
CREATE INDEX IF NOT EXISTS edges_tags_gin ON edges USING GIN (tags);

-- Convenience views
CREATE OR REPLACE VIEW v_neighbors AS
SELECT e.source_node_internal_id AS from_internal_id, e.destiny_node_internal_id AS to_internal_id, e.type
FROM edges e;

CREATE OR REPLACE VIEW v_degrees AS
SELECT n.internal_id AS id,
       COALESCE(out_deg.cnt, 0) AS out_degree,
       COALESCE(in_deg.cnt, 0) AS in_degree,
       COALESCE(out_deg.cnt, 0) + COALESCE(in_deg.cnt, 0) AS total_degree
FROM nodes n
LEFT JOIN (
  SELECT source_node_internal_id AS internal_id, count(*) AS cnt FROM edges GROUP BY source_node_internal_id
) out_deg USING (internal_id)
LEFT JOIN (
  SELECT destiny_node_internal_id AS internal_id, count(*) AS cnt FROM edges GROUP BY destiny_node_internal_id
) in_deg USING (internal_id);

COMMENT ON SCHEMA graph IS 'Property graph schema (nodes, edges, and helpers)';
COMMENT ON TABLE nodes IS 'Graph nodes with flexible JSONB properties';
COMMENT ON TABLE edges IS 'Graph edges (relationships) with optional JSONB properties';
