import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { forms, questions, responses } from "../shared/schema";
import { sql } from "drizzle-orm";
import * as dotenv from "dotenv";

// Load environment variables from .env file
dotenv.config();

// This script initializes the database schema

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL environment variable is required");
  }

  console.log("Connecting to database...");
  const connectionString = process.env.DATABASE_URL;
  const client = postgres(connectionString);
  const db = drizzle(client);

  console.log("Creating tables...");
  
  try {
    // Create forms table
    await client`
      CREATE TABLE IF NOT EXISTS forms (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        title VARCHAR(500) NOT NULL,
        description TEXT,
        action_url TEXT NOT NULL,
        total_questions INTEGER NOT NULL,
        theme VARCHAR(50) NOT NULL DEFAULT 'indigo',
        sections JSONB,
        requires_login BOOLEAN NOT NULL DEFAULT false,
        intro_page JSONB,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `;
    console.log("✅ Forms table created");

    // Create questions table
    await client`
      CREATE TABLE IF NOT EXISTS questions (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        form_id VARCHAR(36) NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
        text TEXT NOT NULL,
        description TEXT,
        type VARCHAR(50) NOT NULL,
        required BOOLEAN NOT NULL DEFAULT false,
        options JSONB,
        field_name VARCHAR(100) NOT NULL,
        "order" INTEGER NOT NULL,
        section_id VARCHAR(36)
      );
    `;
    console.log("✅ Questions table created");

    // Create responses table
    await client`
      CREATE TABLE IF NOT EXISTS responses (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        form_id VARCHAR(36) NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
        answers JSONB NOT NULL,
        submitted_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `;
    console.log("✅ Responses table created");

    console.log("Database initialization complete!");
  } catch (error) {
    console.error("Error initializing database:", error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();