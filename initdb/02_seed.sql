-- Sample data to demonstrate the graph model
SET search_path = graph, public;

-- Seed domain tables (labels and edge types) used by sample data
INSERT INTO node_labels (label) VALUES
  ('node'),
  ('Person'),
  ('Company')
ON CONFLICT DO NOTHING;

INSERT INTO edge_types (type) VALUES
  ('KNOWS'),
  ('WORKS_AT')
ON CONFLICT DO NOTHING;

-- Create some nodes with internal_ids
INSERT INTO nodes (label, internal_id, properties, tags) VALUES
  (
    'Person',
    'person:alice',
    '{
      "name": {"type": "string", "value": "Alice"},
      "age":  {"type": "number", "value": 30}
    }'::jsonb,
    '[{"key":"tag","value":"person"},{"key":"tag","value":"engineer"}]'::jsonb
  ),
  (
    'Person',
    'person:bob',
    '{
      "name": {"type": "string", "value": "Bob"},
      "age":  {"type": "number", "value": 28}
    }'::jsonb,
    '[{"key":"tag","value":"person"}]'::jsonb
  ),
  (
    'Company',
    'company:acme',
    '{
      "name": {"type": "string", "value": "Acme Corp"},
      "industry": {"type": "string", "value": "Manufacturing"}
    }'::jsonb,
    '[{"key":"tag","value":"company"}]'::jsonb
  );

-- Relationships using internal_id references
INSERT INTO edges (source_node_internal_id, destiny_node_internal_id, type, tags, properties) VALUES
  ('person:alice', 'person:bob',  'KNOWS',    '[{"key":"tag","value":"social"}]'::jsonb, '{}'::jsonb)
ON CONFLICT DO NOTHING;

INSERT INTO edges (source_node_internal_id, destiny_node_internal_id, type, tags, properties) VALUES
  ('person:alice', 'company:acme', 'WORKS_AT', '[{"key":"tag","value":"employment"}]'::jsonb, '{"since": {"type": "number", "value": 2020}}'::jsonb)
ON CONFLICT DO NOTHING;

INSERT INTO edges (source_node_internal_id, destiny_node_internal_id, type, tags, properties) VALUES
  ('person:bob',   'company:acme', 'WORKS_AT', '[{"key":"tag","value":"employment"}]'::jsonb, '{"since": {"type": "number", "value": 2022}}'::jsonb)
ON CONFLICT DO NOTHING;
