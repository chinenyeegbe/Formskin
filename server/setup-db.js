const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function setupDatabase() {
  try {
    console.log('Setting up database tables...');
    
    // Create forms table
    await supabase.postgrest.rpc('exec', { 
      query: `
        CREATE TABLE IF NOT EXISTS forms (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          title TEXT NOT NULL,
          description TEXT,
          created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
        );
      `
    });
    
    // Create questions table
    await supabase.postgrest.rpc('exec', { 
      query: `
        CREATE TABLE IF NOT EXISTS questions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          form_id UUID NOT NULL,
          title TEXT NOT NULL,
          type TEXT NOT NULL,
          options JSONB,
          required BOOLEAN DEFAULT false NOT NULL,
          order_index INTEGER NOT NULL,
          created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
          updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
        );
      `
    });
    
    // Create responses table
    await supabase.postgrest.rpc('exec', { 
      query: `
        CREATE TABLE IF NOT EXISTS responses (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          form_id UUID NOT NULL,
          question_id UUID NOT NULL,
          value TEXT,
          created_at TIMESTAMPTZ DEFAULT now() NOT NULL
        );
      `
    });
    
    console.log('Database setup complete!');
  } catch (error) {
    console.error('Error setting up database:', error);
  }
}

setupDatabase();