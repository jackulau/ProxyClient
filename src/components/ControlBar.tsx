import { useState } from "react";
import { Square, RotateCcw, Settings2, Globe, Zap, Timer, Rocket } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { TestConfig } from "@/types/proxy";

interface ControlBarProps {
  config: TestConfig;
  onConfigChange: (config: TestConfig) => void;
  onStartTest: () => void;
  onStopTest: () => void;
  onRetestFailed: () => void;
  isTesting: boolean;
  hasProxies: boolean;
  hasFailedProxies: boolean;
}

export function ControlBar({
  config,
  onConfigChange,
  onStartTest,
  onStopTest,
  onRetestFailed,
  isTesting,
  hasProxies,
  hasFailedProxies,
}: ControlBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="p-3 sm:p-4 rounded-xl border bg-[var(--color-bg-secondary)] border-[var(--color-border)] shadow-sm">
      <div className="flex flex-wrap items-end gap-2 sm:gap-3">
        {/* Target URL */}
        <div className="flex-1 min-w-[180px] sm:min-w-[280px]">
          <label className="flex items-center gap-1.5 text-[9px] sm:text-[10px] font-semibold text-[var(--color-text-muted)] mb-1 sm:mb-1.5 uppercase tracking-wider">
            <Globe className="w-3 h-3 text-[var(--color-accent)]" />
            Target URL
          </label>
          <div className="relative">
            <input
              type="text"
              value={config.targetUrl}
              onChange={(e) =>
                onConfigChange({ ...config, targetUrl: e.target.value })
              }
              placeholder="https://www.google.com"
              className={cn(
                "w-full px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm",
                "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
                "text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]",
                "focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20",
                "transition-all duration-200 hover:border-[var(--color-border-hover)]"
              )}
            />
          </div>
        </div>

        {/* Threads */}
        <div className="w-20 sm:w-28">
          <label className="flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-[10px] font-semibold text-[var(--color-text-muted)] mb-1 sm:mb-1.5 uppercase tracking-wider">
            <Zap className="w-3 h-3 text-[var(--color-warning)]" />
            <span className="hidden sm:inline">Threads</span>
            <span className="sm:hidden">Thr</span>
          </label>
          <div className="relative">
            <input
              type="number"
              min="1"
              max="500"
              value={config.threads}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  threads: Math.min(500, Math.max(1, parseInt(e.target.value) || 1)),
                })
              }
              className={cn(
                "w-full px-2 sm:px-3 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-center",
                "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
                "text-[var(--color-text-primary)]",
                "focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20",
                "transition-all duration-200 hover:border-[var(--color-border-hover)]"
              )}
            />
          </div>
        </div>

        {/* Timeout */}
        <div className="w-20 sm:w-28">
          <label className="flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-[10px] font-semibold text-[var(--color-text-muted)] mb-1 sm:mb-1.5 uppercase tracking-wider">
            <Timer className="w-3 h-3 text-purple-500" />
            <span className="hidden sm:inline">Timeout</span>
            <span className="sm:hidden">Time</span>
          </label>
          <div className="relative">
            <input
              type="number"
              min="1"
              max="60"
              value={config.timeout / 1000}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  timeout: Math.min(60000, Math.max(1000, parseInt(e.target.value) * 1000 || 1000)),
                })
              }
              className={cn(
                "w-full px-2 sm:px-3 py-2 sm:py-2.5 pr-7 sm:pr-9 rounded-lg text-xs sm:text-sm font-semibold text-center",
                "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
                "text-[var(--color-text-primary)]",
                "focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20",
                "transition-all duration-200 hover:border-[var(--color-border-hover)]"
              )}
            />
            <span className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 text-[9px] sm:text-[10px] text-[var(--color-text-muted)]">
              sec
            </span>
          </div>
        </div>

        {/* Advanced Toggle */}
        <motion.button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={cn(
            "p-2 sm:p-2.5 rounded-lg transition-all duration-200",
            "bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-hover)]",
            "border border-[var(--color-border)] hover:border-[var(--color-border-hover)]",
            showAdvanced && "border-[var(--color-accent)] bg-[var(--color-accent)]/10"
          )}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          title="Advanced settings"
        >
          <Settings2 className={cn(
            "w-3.5 h-3.5 sm:w-4 sm:h-4 transition-all duration-300",
            showAdvanced ? "text-[var(--color-accent)] rotate-90" : "text-[var(--color-text-secondary)]"
          )} />
        </motion.button>

        {/* Separator */}
        <div className="hidden sm:block w-px h-10 bg-gradient-to-b from-transparent via-[var(--color-border)] to-transparent" />

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <AnimatePresence mode="wait">
            {isTesting ? (
              <motion.button
                key="stop"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={onStopTest}
                className={cn(
                  "relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200",
                  "bg-[var(--color-error)] hover:bg-[var(--color-error-muted)]",
                  "text-white shadow-md shadow-[var(--color-error)]/20"
                )}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <motion.div
                  animate={{ rotate: [0, 90, 180, 270, 360] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                >
                  <Square className="w-3 h-3 sm:w-3.5 sm:h-3.5" fill="currentColor" />
                </motion.div>
                <span className="hidden sm:inline">Stop Test</span>
                <span className="sm:hidden">Stop</span>
              </motion.button>
            ) : (
              <motion.button
                key="start"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={onStartTest}
                disabled={!hasProxies}
                className={cn(
                  "relative flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200",
                  "bg-[var(--color-success)] hover:bg-[var(--color-success-muted)]",
                  "text-white",
                  hasProxies && "shadow-md shadow-[var(--color-success)]/20",
                  !hasProxies && "opacity-50 cursor-not-allowed bg-[var(--color-text-muted)]"
                )}
                whileHover={hasProxies ? { scale: 1.02 } : {}}
                whileTap={hasProxies ? { scale: 0.98 } : {}}
              >
                <Rocket className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Start Test</span>
                <span className="sm:hidden">Start</span>
              </motion.button>
            )}
          </AnimatePresence>

          <motion.button
            onClick={onRetestFailed}
            disabled={!hasFailedProxies || isTesting}
            className={cn(
              "flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all duration-200",
              "bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-hover)]",
              "border border-[var(--color-border)] hover:border-[var(--color-border-hover)]",
              "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]",
              (!hasFailedProxies || isTesting) && "opacity-50 cursor-not-allowed"
            )}
            whileHover={hasFailedProxies && !isTesting ? { scale: 1.02 } : {}}
            whileTap={hasFailedProxies && !isTesting ? { scale: 0.98 } : {}}
          >
            <RotateCcw className={cn("w-3 h-3 sm:w-3.5 sm:h-3.5", isTesting && "animate-spin")} />
            <span className="hidden sm:inline">Retest Failed</span>
            <span className="sm:hidden">Retry</span>
          </motion.button>
        </div>
      </div>

      {/* Advanced Options */}
      <AnimatePresence>
        {showAdvanced && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-5 pt-5 border-t border-[var(--color-border)]/50">
              <div className="flex flex-wrap items-center gap-6">
                <label className="relative flex items-center gap-3 cursor-pointer group">
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={config.retryFailed}
                      onChange={(e) =>
                        onConfigChange({ ...config, retryFailed: e.target.checked })
                      }
                      className="peer sr-only"
                    />
                    <div className={cn(
                      "w-11 h-6 rounded-full transition-all duration-300",
                      "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
                      "peer-checked:bg-[var(--color-accent)] peer-checked:border-[var(--color-accent)]"
                    )} />
                    <div className={cn(
                      "absolute left-1 top-1 w-4 h-4 rounded-full transition-all duration-300",
                      "bg-[var(--color-text-muted)] shadow-sm",
                      "peer-checked:translate-x-5 peer-checked:bg-white"
                    )} />
                  </div>
                  <span className="text-sm text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)] transition-colors">
                    Auto-retry failed proxies
                  </span>
                </label>

                {/* More options can be added here */}
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--color-accent)]/5 border border-[var(--color-accent)]/20">
                  <Zap className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  <span className="text-xs text-[var(--color-accent)]">
                    {config.threads} concurrent connections
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
