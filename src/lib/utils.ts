import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatLatency(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return "--";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat().format(num);
}

export function getStatusColor(status: string): string {
  switch (status) {
    case "working":
      return "text-[var(--color-success)]";
    case "slow":
      return "text-[var(--color-warning)]";
    case "failed":
      return "text-[var(--color-error)]";
    case "testing":
      return "text-blue-500";
    default:
      return "text-[var(--color-text-muted)]";
  }
}

export function getStatusBgColor(status: string): string {
  switch (status) {
    case "working":
      return "bg-[var(--color-success)]/10 border-[var(--color-success)]/20";
    case "slow":
      return "bg-[var(--color-warning)]/10 border-[var(--color-warning)]/20";
    case "failed":
      return "bg-[var(--color-error)]/10 border-[var(--color-error)]/20";
    case "testing":
      return "bg-blue-500/10 border-blue-500/20";
    default:
      return "bg-[var(--color-text-muted)]/10 border-[var(--color-text-muted)]/20";
  }
}
