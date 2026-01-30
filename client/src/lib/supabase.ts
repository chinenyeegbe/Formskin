import { createClient } from '@supabase/supabase-js'

// Safe Supabase client initialization
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

let client;

if (!supabaseUrl || !supabaseKey) {
  console.warn('Missing Supabase environment variables - using mock client for landing page');
  // Mock client to prevent crash on landing page
  client = {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => { } } } }),
      signInWithOtp: () => Promise.resolve({ error: { message: "Supabase not configured", name: "AuthError", status: 500 } }),
      signOut: () => Promise.resolve({ error: null }),
    }
  } as any;
} else {
  client = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: true,
    },
  });
}

export const supabase = client;