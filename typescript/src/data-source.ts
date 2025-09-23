// This project migrated from TypeORM to Drizzle ORM.
// The former TypeORM DataSource has been removed.
// Use the Drizzle pg client and db exported from src/db.ts instead.

export { client, db } from './db.js';
export { nodes, edges } from '../schema.js';
