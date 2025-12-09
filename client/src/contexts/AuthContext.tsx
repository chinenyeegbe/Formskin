// Re-export auth components from SupabaseAuthContext for backward compatibility
// All auth is now handled through Supabase with magic link only
export {
  SupabaseAuthProvider as AuthProvider,
  useSupabaseAuth as useAuth
} from './SupabaseAuthContext';