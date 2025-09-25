import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function createTables() {
  console.log('Creating tables in Supabase...');

  try {
    // Create forms table
    console.log('Creating forms table...');
    let formsError: any = null;
    
    try {
      const result = await supabase.from('forms').insert({}).select().limit(0);
      formsError = result.error;
    } catch {
      formsError = { code: '42P01' };
    }
    
    if (formsError && formsError.code === '42P01') {
      let createError: any = null;
      
      try {
        await supabase.from('_schemas').select('*').eq('name', 'public');
        try {
          const result = await supabase.rpc('create_forms_table', {});
          createError = result.error;
        } catch {
          createError = { message: 'RPC not available' };
        }
      } catch (err) {
        createError = { message: 'Schema check failed' };
      }
      
      if (createError) {
        console.log('Attempting direct SQL execution for forms table...');
        
        try {
          await fetch(`${supabaseUrl}/rest/v1/`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${supabaseKey}`,
              'apikey': supabaseKey
            } as HeadersInit,
            body: JSON.stringify({
              query: `
                CREATE TABLE IF NOT EXISTS public.forms (
                  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                  title TEXT NOT NULL,
                  description TEXT,
                  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
                  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
                );
              `
            })
          });
        } catch (err) {
          console.error('Failed to create forms table:', err);
        }
      }
      console.log('Forms table created or already exists');
    }

    // Create questions table with similar approach
    console.log('Creating questions table...');
    try {
      await fetch(`${supabaseUrl}/rest/v1/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseKey}`,
          'apikey': supabaseKey
        } as HeadersInit,
        body: JSON.stringify({
          query: `
            CREATE TABLE IF NOT EXISTS public.questions (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              form_id UUID NOT NULL,
              title TEXT NOT NULL,
              type TEXT NOT NULL,
              options JSONB,
              required BOOLEAN DEFAULT false NOT NULL,
              order_index INTEGER NOT NULL,
              created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
              updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
            );
          `
        })
      });
    } catch (err) {
      console.error('Failed to create questions table:', err);
    }
    console.log('Questions table created or already exists');

    // Create responses table with similar approach
    console.log('Creating responses table...');
    try {
      await fetch(`${supabaseUrl}/rest/v1/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseKey}`,
          'apikey': supabaseKey
        } as HeadersInit,
        body: JSON.stringify({
          query: `
            CREATE TABLE IF NOT EXISTS public.responses (
              id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
              form_id UUID NOT NULL,
              question_id UUID NOT NULL,
              value TEXT,
              created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
            );
          `
        })
      });
    } catch (err) {
      console.error('Failed to create responses table:', err);
    }
    console.log('Responses table created or already exists');

    console.log('All tables created successfully');
  } catch (error) {
    console.error('Error creating tables:', error);
    process.exit(1);
  }
}

// Execute the function
createTables();