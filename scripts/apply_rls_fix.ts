import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import fs from "fs";
import path from "path";

async function main() {
  try {
    const { pool } = await import("../server/db");
    const sqlPath = path.join(process.cwd(), "database-migrations", "fix_rls_performance.sql");
    const sql = fs.readFileSync(sqlPath, "utf-8");
    
    console.log("Applying RLS performance fix...");
    await pool.query(sql);
    console.log("Migration applied successfully.");
    await pool.end();
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
}

main();
