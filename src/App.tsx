import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Header } from "@/components/Header";
import { ImportSection } from "@/components/ImportSection";
import { ControlBar } from "@/components/ControlBar";
import { StatsCards } from "@/components/StatsCards";
import { ProxyTable } from "@/components/ProxyTable";
import { useProxies } from "@/hooks/useProxies";
import type { TestConfig } from "@/types/proxy";
import { DEFAULT_CONFIG } from "@/types/proxy";

function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [config, setConfig] = useState<TestConfig>(DEFAULT_CONFIG);

  // Apply dark mode to document
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  const {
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
  } = useProxies();

  const handleStartTest = useCallback(() => {
    startTesting(config);
  }, [startTesting, config]);

  const handleRetestFailed = useCallback(() => {
    // Reset failed proxies and start testing
    startTesting({ ...config, retryFailed: true });
  }, [startTesting, config]);

  const handleExport = useCallback(
    async (format: string) => {
      try {
        const content = await exportProxies(format, false);
        // Copy to clipboard
        await navigator.clipboard.writeText(content);
        // Could also trigger a file download here
      } catch (error) {
        console.error("Export failed:", error);
      }
    },
    [exportProxies]
  );

  return (
    <div className="relative flex flex-col h-screen overflow-hidden bg-[var(--color-bg-primary)]">
      {/* Subtle animated background gradient */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -right-1/2 w-full h-full bg-gradient-radial from-[var(--color-accent)]/[0.03] to-transparent rounded-full" />
        <div className="absolute -bottom-1/2 -left-1/2 w-full h-full bg-gradient-radial from-purple-500/[0.03] to-transparent rounded-full" />
      </div>

      {/* Header */}
      <Header
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />

      {/* Main Content */}
      <main className="relative flex-1 overflow-y-auto overflow-x-hidden p-4 flex flex-col gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
          className="flex flex-col gap-4 shrink-0"
        >
          {/* Import Section */}
          <ImportSection
            onImportText={importFromText}
            onImportCsv={importFromCsv}
            onImportJson={importFromJson}
            onClearAll={clearProxies}
            totalProxies={stats.total}
            isLoading={isLoading}
          />

          {/* Control Bar */}
          <ControlBar
            config={config}
            onConfigChange={setConfig}
            onStartTest={handleStartTest}
            onStopTest={stopTesting}
            onRetestFailed={handleRetestFailed}
            isTesting={isTesting}
            hasProxies={stats.total > 0}
            hasFailedProxies={stats.failed > 0}
          />
        </motion.div>

        {/* Stats Cards */}
        <div className="shrink-0">
          <StatsCards stats={stats} isTesting={isTesting} />
        </div>

        {/* Proxy Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1, ease: [0.4, 0, 0.2, 1] }}
          className="flex-1 min-h-[300px]"
        >
          <ProxyTable
            proxies={proxies}
            onDelete={deleteProxies}
            onExport={handleExport}
            isTesting={isTesting}
          />
        </motion.div>
      </main>

      {/* Progress Bar (shown when testing) */}
      <AnimatePresence>
        {isTesting && stats.total > 0 && (
          <motion.div
            initial={{ opacity: 0, scaleY: 0 }}
            animate={{ opacity: 1, scaleY: 1 }}
            exit={{ opacity: 0, scaleY: 0 }}
            className="relative h-1.5 bg-[var(--color-bg-tertiary)] overflow-hidden origin-bottom"
          >
            {/* Background shimmer */}
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent"
              animate={{ x: ["-100%", "100%"] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
            />

            {/* Progress fill */}
            <motion.div
              className="h-full progress-bar"
              initial={{ width: 0 }}
              animate={{
                width: `${((stats.working + stats.slow + stats.failed) / stats.total) * 100}%`,
              }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />

            {/* Glow effect at the edge */}
            <motion.div
              className="absolute top-0 h-full w-8 bg-gradient-to-r from-transparent to-white/30"
              style={{
                left: `${((stats.working + stats.slow + stats.failed) / stats.total) * 100 - 2}%`,
              }}
              animate={{ opacity: [0.3, 0.8, 0.3] }}
              transition={{ duration: 1, repeat: Infinity }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
