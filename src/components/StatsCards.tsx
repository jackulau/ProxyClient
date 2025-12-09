import { motion } from "framer-motion";
import { Activity, CheckCircle, AlertTriangle, XCircle, Gauge, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProxyStats } from "@/types/proxy";

interface StatsCardsProps {
  stats: ProxyStats;
  isTesting: boolean;
}

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  colorClass: string;
  bgClass: string;
  borderClass: string;
  glowColor?: string;
  delay?: number;
  isAnimating?: boolean;
}

function StatCard({
  label,
  value,
  icon,
  colorClass,
  bgClass,
  borderClass,
  glowColor,
  delay = 0,
  isAnimating,
}: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
      className={cn(
        "relative p-2.5 rounded-lg border transition-all duration-300 group cursor-default",
        "bg-[var(--color-bg-secondary)]",
        borderClass,
        "hover:shadow-lg hover:border-[var(--color-border-hover)]"
      )}
      style={{
        boxShadow: glowColor && isAnimating ? `0 0 20px ${glowColor}` : undefined,
      }}
    >
      {/* Subtle background gradient */}
      <div className={cn(
        "absolute inset-0 opacity-30 rounded-lg",
        bgClass
      )} />

      {/* Content - Simple vertical layout */}
      <div className="relative flex flex-col gap-1">
        {/* Top row: icon and label */}
        <div className="flex items-center gap-1.5">
          <div className={cn("shrink-0 [&>svg]:w-3.5 [&>svg]:h-3.5", colorClass)}>{icon}</div>
          <p className="text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wide">
            {label}
          </p>
        </div>

        {/* Value */}
        <motion.p
          key={value}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={cn("text-xl font-bold tabular-nums", colorClass)}
        >
          {value}
        </motion.p>
      </div>

      {/* Animated progress bar when testing */}
      {isAnimating && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 overflow-hidden rounded-b-lg bg-[var(--color-bg-tertiary)]">
          <motion.div
            className="h-full w-1/3"
            style={{
              background: `linear-gradient(90deg, transparent, ${glowColor || "rgba(99, 102, 241, 0.8)"}, transparent)`,
            }}
            animate={{
              x: ["-100%", "400%"],
            }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              ease: "linear",
            }}
          />
        </div>
      )}
    </motion.div>
  );
}

export function StatsCards({ stats, isTesting }: StatsCardsProps) {
  return (
    <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
      <StatCard
        label="Total"
        value={stats.total.toLocaleString()}
        icon={<Activity />}
        colorClass="text-[var(--color-text-primary)]"
        bgClass="bg-gradient-to-br from-[var(--color-bg-tertiary)]/50 to-[var(--color-bg-hover)]/30"
        borderClass="border-[var(--color-border)] hover:border-[var(--color-border-hover)]"
        delay={0}
      />
      <StatCard
        label="Working"
        value={stats.working.toLocaleString()}
        icon={<CheckCircle />}
        colorClass="text-[var(--color-success)]"
        bgClass="bg-gradient-to-br from-[var(--color-success)]/10 to-[var(--color-success)]/5"
        borderClass="border-[var(--color-success)]/20 hover:border-[var(--color-success)]/40"
        glowColor="rgba(34, 197, 94, 0.3)"
        delay={0.05}
      />
      <StatCard
        label="Slow"
        value={stats.slow.toLocaleString()}
        icon={<AlertTriangle />}
        colorClass="text-[var(--color-warning)]"
        bgClass="bg-gradient-to-br from-[var(--color-warning)]/10 to-[var(--color-warning)]/5"
        borderClass="border-[var(--color-warning)]/20 hover:border-[var(--color-warning)]/40"
        glowColor="rgba(245, 158, 11, 0.3)"
        delay={0.1}
      />
      <StatCard
        label="Failed"
        value={stats.failed.toLocaleString()}
        icon={<XCircle />}
        colorClass="text-[var(--color-error)]"
        bgClass="bg-gradient-to-br from-[var(--color-error)]/10 to-[var(--color-error)]/5"
        borderClass="border-[var(--color-error)]/20 hover:border-[var(--color-error)]/40"
        glowColor="rgba(239, 68, 68, 0.2)"
        delay={0.15}
      />
      <StatCard
        label="Testing"
        value={stats.testing.toLocaleString()}
        icon={
          <Zap
            className={cn(
              isTesting && stats.testing > 0 && "animate-pulse"
            )}
            fill={isTesting && stats.testing > 0 ? "currentColor" : "none"}
          />
        }
        colorClass="text-blue-500"
        bgClass="bg-gradient-to-br from-blue-500/10 to-blue-500/5"
        borderClass="border-blue-500/20 hover:border-blue-500/40"
        glowColor="rgba(59, 130, 246, 0.4)"
        delay={0.2}
        isAnimating={isTesting && stats.testing > 0}
      />
      <StatCard
        label="Latency"
        value={stats.avgLatency ? `${stats.avgLatency}ms` : "--"}
        icon={<Gauge />}
        colorClass="text-[var(--color-accent)]"
        bgClass="bg-gradient-to-br from-[var(--color-accent)]/10 to-purple-500/5"
        borderClass="border-[var(--color-accent)]/20 hover:border-[var(--color-accent)]/40"
        glowColor="rgba(99, 102, 241, 0.3)"
        delay={0.25}
      />
    </div>
  );
}
