import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Lazy initialization for Supabase client to support Cloudflare Workers
// where process.env is only available inside request handlers (after middleware runs)

let _supabaseAdmin: SupabaseClient | null = null;

export const supabaseAdmin = new Proxy({} as SupabaseClient, {
  get: (_target, prop) => {
    if (!_supabaseAdmin) {
      const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
      const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.VITE_SUPABASE_ANON_KEY!

      if (!supabaseUrl) {
        throw new Error('Missing VITE_SUPABASE_URL or SUPABASE_URL environment variable');
      }

      if (!supabaseServiceKey) {
        console.warn('No SUPABASE_SERVICE_KEY or SUPABASE_SECRET_KEY found, using VITE_SUPABASE_ANON_KEY (limited permissions)');
      }

      _supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      });
    }

    // @ts-ignore
    return _supabaseAdmin[prop];
  }
});

// Client for user-scoped operations (pass user token)
export function getSupabaseClient(token?: string) {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error('Missing VITE_SUPABASE_URL or SUPABASE_URL environment variable');
  }

  return createClient(supabaseUrl, process.env.VITE_SUPABASE_ANON_KEY!, {
    auth: {
      persistSession: false,
    },
    global: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  });
}
