import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_ANON_KEY!;

if (!supabaseUrl) {
  throw new Error('Missing VITE_SUPABASE_URL environment variable');
}

if (!supabaseServiceKey) {
  console.warn('No SUPABASE_SERVICE_KEY found, using VITE_SUPABASE_ANON_KEY (limited permissions)');
}

let _supabaseAdmin: ReturnType<typeof createClient> | null = null;

// Lazy initialization to avoid top-level side effects (Cloudflare Workers constraint)
export const supabaseAdmin = new Proxy({} as ReturnType<typeof createClient>, {
  get(_target, prop) {
    if (!_supabaseAdmin) {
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
  return createClient(supabaseUrl, process.env.VITE_SUPABASE_ANON_KEY!, {
    auth: {
      persistSession: false,
    },
    global: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  });
}
