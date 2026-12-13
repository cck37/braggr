import { games } from "@braggr/shared";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

// Phase 0 placeholder: proves the SPA, the typed API client, and the shared package are wired up.
export function App() {
  const health = useQuery({
    queryKey: ["health"],
    queryFn: async () => (await api.health.$get()).json(),
  });

  return (
    <main className="mx-auto max-w-xl p-6 space-y-6">
      <h1 className="text-4xl">Braggr</h1>
      <p>API: {health.isPending ? "…" : health.data?.ok ? "online" : "offline"}</p>
      <div className="flex flex-wrap gap-3">
        {games.map((g) => (
          <Button key={g.id} variant="neutral" size="sm">
            {g.name}
          </Button>
        ))}
      </div>
    </main>
  );
}
