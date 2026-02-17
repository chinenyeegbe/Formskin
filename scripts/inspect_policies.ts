
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import pg from 'pg';
const { Pool } = pg;

async function inspectPolicies() {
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
    
    // Inspect existing RLS policies
    console.log("\nExisting RLS Policies for forms and form_enhancements:");
    const policiesRes = await pool.query(`
      SELECT schemaname, tablename, policyname, cmd, qual, with_check 
      FROM pg_policies 
      WHERE schemaname = 'public' 
      AND tablename IN ('forms', 'form_enhancements', 'form_claims')
      ORDER BY tablename;
    `);
    
    policiesRes.rows.forEach(row => {
      console.log(`\nTable: ${row.tablename}`);
      console.log(`Policy: ${row.policyname}`);
      console.log(`Command: ${row.cmd}`);
      console.log(`USING: ${row.qual}`);
      console.log(`WITH CHECK: ${row.with_check}`);
    });

  } catch (error) {
    console.error("Error inspecting policies:", error);
  } finally {
    await pool.end();
  }
}

inspectPolicies();
