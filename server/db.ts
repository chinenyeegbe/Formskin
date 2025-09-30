import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { forms, questions, responses } from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

// Create the connection
const connectionString = process.env.DATABASE_URL;
const sql = postgres(connectionString);
export const db = drizzle(sql, {
  schema: { forms, questions, responses },
});

export type Database = typeof db;