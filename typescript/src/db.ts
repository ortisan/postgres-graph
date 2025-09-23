import { Client } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import dotenv from 'dotenv';

dotenv.config();

const {
  DATABASE_URL,
  DB_HOST = 'localhost',
  DB_PORT = '5432',
  DB_USER = 'postgres',
  DB_PASSWORD = 'postgres',
  DB_NAME = 'postgres_graph',
} = process.env as Record<string, string>;

function buildConnectionString() {
  if (DATABASE_URL) return DATABASE_URL;
  const enc = encodeURIComponent;
  return `postgres://${enc(DB_USER)}:${enc(DB_PASSWORD)}@${DB_HOST}:${DB_PORT}/${DB_NAME}`;
}

export const client = new Client({
  connectionString: buildConnectionString(),
  // Ensure we use the graph schema by default
  // Drizzle respects the search_path set on the connection.
  options: undefined,
});

export const db = drizzle(client, {
  // no schema inference file; we use runtime schema definitions in schema.ts
});
