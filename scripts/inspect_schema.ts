
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import pg from 'pg';
const { Pool } = pg;

async function inspectSchema() {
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
    
    // Inspect form_claims
    console.log("\nColumns in form_claims:");
    const claimsRes = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'public' AND table_name = 'form_claims';
    `);
    claimsRes.rows.forEach(row => console.log(`- ${row.column_name} (${row.data_type})`));

    // Inspect workspace_members
    console.log("\nColumns in workspace_members:");
    const membersRes = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'public' AND table_name = 'workspace_members';
    `);
    membersRes.rows.forEach(row => console.log(`- ${row.column_name} (${row.data_type})`));

    // Inspect workspaces
    console.log("\nColumns in workspaces:");
    const workspacesRes = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'public' AND table_name = 'workspaces';
    `);
    workspacesRes.rows.forEach(row => console.log(`- ${row.column_name} (${row.data_type})`));

    // Inspect form_enhancements
    console.log("\nColumns in form_enhancements:");
    const enhancementsRes = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'public' AND table_name = 'form_enhancements';
    `);
    if (enhancementsRes.rows.length === 0) {
      console.log("Table form_enhancements not found.");
    } else {
      enhancementsRes.rows.forEach(row => console.log(`- ${row.column_name} (${row.data_type})`));
    }

    // Inspect forms
    console.log("\nColumns in forms:");
    const formsRes = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_schema = 'public' AND table_name = 'forms';
    `);
    if (formsRes.rows.length === 0) {
      console.log("Table forms not found.");
    } else {
      formsRes.rows.forEach(row => console.log(`- ${row.column_name} (${row.data_type})`));
    }

  } catch (error) {
    console.error("Error inspecting schema:", error);
  } finally {
    await pool.end();
  }
}

inspectSchema();
