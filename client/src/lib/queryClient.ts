import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    // Try to parse JSON and extract the user-friendly error message
    try {
      const json = JSON.parse(text);
      if (json.error) {
        // Log full details fordebugging, surface only the message to users
        console.error(`API error ${res.status}:`, json);
        throw new Error(json.error);
      }
    } catch (e) {
      // If it's already our extracted Error, rethrow it
      if (e instanceof Error && !e.message.startsWith('{')) {
        throw e;
      }
    }
    // Fallback: generic message instead of raw text
    throw new Error(text || res.statusText || 'Something went wrong');
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  const res = await fetch(url, {
    method,
    headers: {
      ...(data ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
    async ({ queryKey }) => {
      // Validate that queryKey is an array
      if (!Array.isArray(queryKey)) {
        throw new Error('Query key must be an array');
      }

      // Validate that all parts are strings or can be converted to strings
      const url = queryKey
        .filter(part => part !== null && part !== undefined)
        .map(part => String(part))
        .join("/");

      if (!url) {
        throw new Error('Query key produced an empty URL');
      }

      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(url, {
        credentials: "include",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (unauthorizedBehavior === "returnNull" && res.status === 401) {
        return null;
      }

      await throwIfResNotOk(res);
      return await res.json();
    };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
