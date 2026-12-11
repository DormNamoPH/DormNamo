import pg from "pg";

// One pool of database connections, shared by the API routes and the login code.
export const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
