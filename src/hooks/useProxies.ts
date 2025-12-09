import { useState, useCallback, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Proxy, ProxyStats, TestConfig, TestResult } from "@/types/proxy";

const INITIAL_STATS: ProxyStats = {
  total: 0,
  working: 0,
  slow: 0,
  failed: 0,
  untested: 0,
  testing: 0,
};

export function useProxies() {
  const [proxies, setProxies] = useState<Proxy[]>([]);
  const [stats, setStats] = useState<ProxyStats>(INITIAL_STATS);
  const [isTesting, setIsTesting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const statsDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingUpdatesRef = useRef<Map<string, TestResult>>(new Map());
  const batchUpdateRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch proxies from backend
  const fetchProxies = useCallback(async () => {
    try {
      const data = await invoke<Proxy[]>("get_proxies");
      setProxies(data);
    } catch (error) {
      console.error("Failed to fetch proxies:", error);
    }
  }, []);

  // Fetch stats from backend
  const fetchStats = useCallback(async () => {
    try {
      const data = await invoke<ProxyStats>("get_proxy_stats");
      setStats(data);
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  }, []);

  // Debounced stats fetch to avoid excessive calls during testing
  const debouncedFetchStats = useCallback(() => {
    if (statsDebounceRef.current) {
      clearTimeout(statsDebounceRef.current);
    }
    statsDebounceRef.current = setTimeout(() => {
      fetchStats();
    }, 100); // 100ms debounce
  }, [fetchStats]);

  // Import proxies from text
  const importFromText = useCallback(
    async (content: string, proxyType: string = "http") => {
      setIsLoading(true);
      try {
        const imported = await invoke<Proxy[]>("import_proxies_from_text", {
          content,
          proxyType,
        });
        await invoke("add_proxies", { proxies: imported });
        await fetchProxies();
        await fetchStats();
        return imported.length;
      } catch (error) {
        console.error("Failed to import proxies:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchProxies, fetchStats]
  );

  // Import proxies from CSV
  const importFromCsv = useCallback(
    async (content: string) => {
      setIsLoading(true);
      try {
        const imported = await invoke<Proxy[]>("import_proxies_from_csv", {
          content,
        });
        await invoke("add_proxies", { proxies: imported });
        await fetchProxies();
        await fetchStats();
        return imported.length;
      } catch (error) {
        console.error("Failed to import CSV:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchProxies, fetchStats]
  );

  // Import proxies from JSON
  const importFromJson = useCallback(
    async (content: string) => {
      setIsLoading(true);
      try {
        const imported = await invoke<Proxy[]>("import_proxies_from_json", {
          content,
        });
        await invoke("add_proxies", { proxies: imported });
        await fetchProxies();
        await fetchStats();
        return imported.length;
      } catch (error) {
        console.error("Failed to import JSON:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [fetchProxies, fetchStats]
  );

  // Clear all proxies
  const clearProxies = useCallback(async () => {
    try {
      await invoke("clear_proxies");
      setProxies([]);
      setStats(INITIAL_STATS);
    } catch (error) {
      console.error("Failed to clear proxies:", error);
      throw error;
    }
  }, []);

  // Delete selected proxies
  const deleteProxies = useCallback(
    async (ids: string[]) => {
      try {
        await invoke("delete_proxies", { ids });
        await fetchProxies();
        await fetchStats();
      } catch (error) {
        console.error("Failed to delete proxies:", error);
        throw error;
      }
    },
    [fetchProxies, fetchStats]
  );

  // Start testing
  const startTesting = useCallback(
    async (config: TestConfig) => {
      try {
        setIsTesting(true);
        await invoke("start_testing", { config });
      } catch (error) {
        console.error("Failed to start testing:", error);
        setIsTesting(false);
        throw error;
      }
    },
    []
  );

  // Stop testing
  const stopTesting = useCallback(async () => {
    try {
      await invoke("stop_testing");
      setIsTesting(false);
      await fetchProxies();
      await fetchStats();
    } catch (error) {
      console.error("Failed to stop testing:", error);
      throw error;
    }
  }, [fetchProxies, fetchStats]);

  // Export proxies
  const exportProxies = useCallback(
    async (format: string, includeAuth: boolean = false) => {
      try {
        const workingProxies = proxies.filter(
          (p) => p.status === "working" || p.status === "slow"
        );
        const result = await invoke<string>("export_proxies_to_string", {
          proxies: workingProxies,
          format,
          includeAuth,
        });
        return result;
      } catch (error) {
        console.error("Failed to export proxies:", error);
        throw error;
      }
    },
    [proxies]
  );

  // Batch proxy updates to reduce re-renders
  const flushPendingUpdates = useCallback(() => {
    if (pendingUpdatesRef.current.size === 0) return;

    const updates = new Map(pendingUpdatesRef.current);
    pendingUpdatesRef.current.clear();

    setProxies((prev) =>
      prev.map((proxy) => {
        const update = updates.get(proxy.id);
        if (update) {
          return {
            ...proxy,
            status: update.status,
            latency: update.latency,
            country: update.country,
            anonymity: update.anonymity,
            errorMessage: update.errorMessage,
          };
        }
        return proxy;
      })
    );
  }, []);

  // Listen for events from Rust
  useEffect(() => {
    const unlistenResult = listen<TestResult>("proxy-result", (event) => {
      // Queue update instead of immediate state update
      pendingUpdatesRef.current.set(event.payload.proxyId, event.payload);

      // Batch updates every 50ms for better performance
      if (!batchUpdateRef.current) {
        batchUpdateRef.current = setTimeout(() => {
          flushPendingUpdates();
          batchUpdateRef.current = null;
        }, 50);
      }

      // Use debounced version to avoid excessive calls during rapid testing
      debouncedFetchStats();
    });

    const unlistenTesting = listen<string>("proxy-testing", (event) => {
      setProxies((prev) =>
        prev.map((proxy) =>
          proxy.id === event.payload
            ? { ...proxy, status: "testing" as const }
            : proxy
        )
      );
    });

    const unlistenComplete = listen("testing-complete", () => {
      // Flush any pending updates immediately
      if (batchUpdateRef.current) {
        clearTimeout(batchUpdateRef.current);
        batchUpdateRef.current = null;
      }
      flushPendingUpdates();

      setIsTesting(false);
      // Clear any pending debounced call and fetch immediately
      if (statsDebounceRef.current) {
        clearTimeout(statsDebounceRef.current);
        statsDebounceRef.current = null;
      }
      fetchProxies();
      fetchStats();
    });

    return () => {
      unlistenResult.then((f) => f());
      unlistenTesting.then((f) => f());
      unlistenComplete.then((f) => f());
      // Clear timers on cleanup
      if (statsDebounceRef.current) {
        clearTimeout(statsDebounceRef.current);
      }
      if (batchUpdateRef.current) {
        clearTimeout(batchUpdateRef.current);
      }
    };
  }, [fetchProxies, fetchStats, debouncedFetchStats, flushPendingUpdates]);

  // Initial fetch
  useEffect(() => {
    fetchProxies();
    fetchStats();
  }, [fetchProxies, fetchStats]);

  return {
    proxies,
    stats,
    isTesting,
    isLoading,
    importFromText,
    importFromCsv,
    importFromJson,
    clearProxies,
    deleteProxies,
    startTesting,
    stopTesting,
    exportProxies,
    refreshProxies: fetchProxies,
    refreshStats: fetchStats,
  };
}
