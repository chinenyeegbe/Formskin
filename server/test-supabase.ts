import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '../.env' });

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing supabase credentials");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  console.log("Creating test form...");

  // Fake User UUID
  const testUserId = "00000000-0000-0000-0000-000000000000";

  const payload = {
    user_id: testUserId,
    external_provider: 'google_forms',
    external_form_id: `test_${Date.now()}`,
    original_url: 'https://docs.google.com/forms/d/e/test/viewform',
    beautified_url: `/f/test`,
    title: 'Test Form',
    description: 'Test description',
    is_archived: false,
    created_at: new Date().toISOString()
  };

  const { data, error } = await supabase.from('forms').insert(payload).select().single();

  if (error) {
    console.error("Insert error:", error);
  } else {
    console.log("Inserted form successfully:", data);
    console.log("Did user_id persist?", data.user_id === testUserId);
  }
}

run();
