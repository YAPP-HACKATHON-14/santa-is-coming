import { useEffect, useState } from "react";
import type { RequestError, Result } from "@/lib/api/participation";

// Applications and organizer history have different permissions and independent cursors.
export function usePodHistory<T>(fetchItems: (signal: AbortSignal, cursor?: string) => Promise<Result<T[]>>) {
  const [items, setItems] = useState<T[]>([]);
  const [request, setRequest] = useState<{ cursor?: string }>({});
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchItems(controller.signal, request.cursor).then((result) => {
      if (controller.signal.aborted) return;
      if ("error" in result) setError(result.error);
      else {
        setItems((current) => request.cursor ? [...current, ...result.data] : result.data);
        setNext(result.nextCursor ?? null);
      }
      setLoading(false);
    });
    return () => controller.abort();
  }, [request, fetchItems]);

  function load(cursor?: string) {
    if (loading) return;
    setLoading(true);
    setError(null);
    setRequest({ cursor });
  }

  return {
    items, error, loading, hasMore: !!next && !loading && !error,
    onMore: () => load(next ?? undefined), onRetry: () => load(request.cursor),
  };
}
