import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Lazy load env vars inside the client creators to support Cloudflare bindings

type SupabaseClientAny = SupabaseClient<any, any, any>;
let _supabaseAdmin: SupabaseClientAny | null = null;

// Lazy initialization to avoid top-level side effects (Cloudflare Workers constraint)
export const supabaseAdmin = new Proxy({} as SupabaseClientAny, {
  get(_target, prop) {
    if (!_supabaseAdmin) {
      const supabaseUrl = process.env.VITE_SUPABASE_URL;
      const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !supabaseServiceKey) {
        throw new Error("Missing Supabase credentials. Ensure VITE_SUPABASE_URL and SUPABASE_SERVICE_KEY/VITE_SUPABASE_ANON_KEY are set.");
      }

      _supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }) as SupabaseClientAny;
    }
    return Reflect.get(_supabaseAdmin, prop);
  }
});

// Client for user-scoped operations (pass user token)
export function getSupabaseClient(token?: string): SupabaseClientAny {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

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
  }) as SupabaseClientAny;
}
