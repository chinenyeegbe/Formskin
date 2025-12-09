// Re-export auth hook from SupabaseAuthContext for backward compatibility
// All auth is now handled through Supabase
export { useSupabaseAuth as useAuth } from '@/contexts/SupabaseAuthContext';

