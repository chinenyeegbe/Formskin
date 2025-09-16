// Simple database connection test
import { db } from "./db";
import { sql } from "drizzle-orm";

async function testConnection() {
  try {
    // Test basic connection
    const result = await db.execute(sql`SELECT NOW() as current_time`);
    console.log("✅ Database connection successful:", result[0]);
    
    // Check for existing tables
    const tables = await db.execute(sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
    `);
    
    console.log("📋 Existing tables:", tables.map(t => t.table_name));
    
    if (tables.length === 0) {
      console.log("✨ Fresh database - safe to create new schema");
    } else {
      console.log("⚠️  Existing tables found - need to match schema");
    }
    
  } catch (error) {
    console.error("❌ Database connection failed:", error);
  }
}

testConnection();