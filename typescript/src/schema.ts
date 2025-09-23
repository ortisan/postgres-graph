import { pgSchema, pgTable, bigint, varchar, jsonb, timestamp } from 'drizzle-orm/pg-core';

const graph = pgSchema('graph');

export const nodes = graph.table('nodes', {
  id: bigint('id', { mode: 'string' }).primaryKey(),
  label: varchar('label', { length: 50 }).notNull().default('node'),
  internalId: varchar('internal_id', { length: 100 }),
  tags: jsonb('tags').notNull().default([]),
  properties: jsonb('properties').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

export const edges = graph.table('edges', {
  id: bigint('id', { mode: 'string' }).primaryKey(),
  type: varchar('type', { length: 50 }).notNull().default('edge'),
  sourceNodeInternalId: varchar('source_node_internal_id', { length: 100 }).notNull(),
  destinyNodeInternalId: varchar('destiny_node_internal_id', { length: 100 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});
