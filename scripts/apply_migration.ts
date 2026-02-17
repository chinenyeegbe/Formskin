
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import pg from 'pg';
import fs from 'fs';
import path from 'path';

const { Pool } = pg;

async function applyMigration() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL not found in environment variables.");
    process.exit(1);
  }

  let connectionString = process.env.DATABASE_URL;
  if (connectionString.includes(':[') && connectionString.includes(']@')) {
      connectionString = connectionString.replace(':[' , ':').replace(']@', '@');
  }

  const pool = new Pool({ connectionString });

  try {
    console.log("Connecting to database...");
    
    const migrationPath = path.join(process.cwd(), 'database-migrations', 'fix_rls_performance.sql');
    if (!fs.existsSync(migrationPath)) {
        console.error(`Migration file not found at ${migrationPath}`);
        process.exit(1);
    }

    const migrationSql = fs.readFileSync(migrationPath, 'utf8');
    console.log(`Applying migration from ${migrationPath}...`);

    await pool.query(migrationSql);
    
    console.log("Migration applied successfully!");

  } catch (error) {
    console.error("Error applying migration:", error);
  } finally {
    await pool.end();
  }
}

applyMigration();
