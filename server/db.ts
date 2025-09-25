import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { forms, questions, responses } from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

// Create the connection
const connectionString = process.env.DATABASE_URL;
// Ensure connection string doesn't contain incorrect db. prefix
const correctedConnectionString = connectionString.replace('db.dmtpjcsncsxcbfboentj.supabase.co', 'dmtpjcsncsxcbfboentj.supabase.co');
// Add longer timeout for connection (30 seconds)
const sql = postgres(correctedConnectionString, {
  connect_timeout: 30,
});
export const db = drizzle(sql, {
  schema: { forms, questions, responses },
});

export type Database = typeof db;