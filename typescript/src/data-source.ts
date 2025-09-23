import 'reflect-metadata';
import { DataSource } from 'typeorm';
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

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: DATABASE_URL,
  host: DATABASE_URL ? undefined : DB_HOST,
  port: DATABASE_URL ? undefined : parseInt(DB_PORT, 10),
  username: DATABASE_URL ? undefined : DB_USER,
  password: DATABASE_URL ? undefined : DB_PASSWORD,
  database: DATABASE_URL ? undefined : DB_NAME,
  schema: 'graph',
  synchronize: false, // Schema is managed by SQL scripts
  logging: false,
  entities: [
    new URL('./entities/NodeLabel.js', import.meta.url).pathname,
    new URL('./entities/EdgeType.js', import.meta.url).pathname,
    new URL('./entities/Node.js', import.meta.url).pathname,
    new URL('./entities/Edge.js', import.meta.url).pathname,
  ],
});
