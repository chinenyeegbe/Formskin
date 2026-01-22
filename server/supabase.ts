import { createClient } from '@supabase/supabase-js';

// Lazy load env vars inside the client creators to support Cloudflare bindings

let _supabaseAdmin: ReturnType<typeof createClient> | null = null;

// Lazy initialization to avoid top-level side effects (Cloudflare Workers constraint)
export const supabaseAdmin = new Proxy({} as any, {
  get(_target, prop) {
    if (!_supabaseAdmin) {
      const supabaseUrl = process.env.VITE_SUPABASE_URL;
      const supabaseServiceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      if (!supabaseUrl || !supabaseServiceKey) {
        throw new Error("Missing Supabase credentials. Ensure VITE_SUPABASE_URL and SUPABASE_SECRET_KEY/VITE_SUPABASE_PUBLISHABLE_KEY are set.");
      }

      _supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      });
    }
    return Reflect.get(_supabaseAdmin, prop);
  }
});

// Client for user-scoped operations (pass user token)
export function getSupabaseClient(token?: string) {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !anonKey) {
    throw new Error("Missing Supabase credentials for client.");
  }

  return createClient(supabaseUrl, anonKey, {
    auth: {
      persistSession: false,
    },
    global: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  });
}
