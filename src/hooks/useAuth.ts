import { useQuery } from "@tanstack/react-query";
import { getCurrentUser } from "@/lib/auth.functions";

export function useAuth() {
  const query = useQuery({ queryKey: ["current-user"], queryFn: () => getCurrentUser() });
  return { user: query.data ?? null, loading: query.isLoading };
}
