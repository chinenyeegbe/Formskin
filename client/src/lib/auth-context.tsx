import { useQuery } from "@tanstack/react-query";

interface User {
  id: string;
  email?: string;
}

export function useAuth() {
  const { data: user } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    retry: false,
    staleTime: Infinity,
  });

  return {
    user: user || null,
    isAuthenticated: !!user,
  };
}
