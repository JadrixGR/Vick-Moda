import { useQuery } from "@tanstack/react-query";
import { getCurrentUser } from "@/lib/auth.functions";

export function useAuth(enabled = true) {
  const query = useQuery({
    queryKey: ["current-user"],
    queryFn: () => getCurrentUser(),
    enabled,
    retry: false,
  });
  return { user: query.data ?? null, loading: query.isLoading, error: query.error };
}
