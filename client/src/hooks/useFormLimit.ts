import { useQuery } from '@tanstack/react-query';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';

interface FormLimitData {
  formCount: number;
  limit: number;
  isPremium: boolean;
  canCreateMore: boolean;
}

export function useFormLimit() {
  const { user } = useSupabaseAuth();
  
  return useQuery<FormLimitData>({
    queryKey: ['/api/forms/limit', user?.id],
    enabled: !!user,
    staleTime: 30000, // Cache for 30 seconds
  });
}
