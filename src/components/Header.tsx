import { Moon, Sun, Github, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface HeaderProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function Header({ darkMode, onToggleDarkMode }: HeaderProps) {
  return (
    <header className="relative flex items-center justify-between px-6 py-3.5 border-b border-[var(--color-border)]/50 bg-[var(--color-bg-secondary)]/80 backdrop-blur-xl">
      {/* Subtle gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-[var(--color-accent)]/[0.03] via-transparent to-purple-500/[0.03] pointer-events-none" />

      {/* Decorative line at top */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--color-accent)]/50 to-transparent" />

      <div className="relative flex items-center gap-4">
        {/* Animated Logo */}
        <motion.div
          className="relative group cursor-pointer"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
        >
          {/* Glow effect */}
          <div className="absolute inset-0 bg-gradient-to-br from-[var(--color-accent)] to-purple-500 rounded-xl blur-xl opacity-30 group-hover:opacity-60 transition-opacity duration-500" />

          {/* Icon container */}
          <div className="relative rounded-xl shadow-lg shadow-[var(--color-accent)]/25 ring-1 ring-white/10 overflow-hidden">
            <motion.div
              animate={{
                rotate: [0, 5, -5, 0],
              }}
              transition={{
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            >
              <img src="/logo.svg" alt="ProxyClient Logo" className="w-10 h-10" />
            </motion.div>
          </div>
        </motion.div>

        {/* Title & Description */}
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold gradient-text-animated tracking-tight">
              ProxyClient
            </h1>
            <motion.span
              className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest bg-gradient-to-r from-[var(--color-accent)]/15 to-purple-500/15 text-[var(--color-accent)] rounded-md border border-[var(--color-accent)]/20"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Pro
            </motion.span>
          </div>
          <p className="text-[11px] text-[var(--color-text-muted)] flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--color-success)] animate-pulse" />
              <span>High-Performance Proxy Testing</span>
            </span>
          </p>
        </div>
      </div>

      <div className="relative flex items-center gap-2">
        {/* Version Badge */}
        <motion.div
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--color-bg-tertiary)]/50 border border-[var(--color-border)]/50 text-[11px] text-[var(--color-text-muted)]"
          whileHover={{ scale: 1.02, borderColor: 'var(--color-border-hover)' }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent)]" />
          <span className="font-mono font-medium">v1.0.0</span>
        </motion.div>

        {/* Separator */}
        <div className="hidden sm:block w-px h-5 bg-[var(--color-border)]/50" />

        {/* GitHub Link */}
        <motion.a
          href="https://github.com"
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all duration-200",
            "bg-[var(--color-bg-tertiary)]/50 hover:bg-[var(--color-bg-hover)]",
            "border border-[var(--color-border)]/50 hover:border-[var(--color-border-hover)]",
            "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]",
            "group"
          )}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          title="View on GitHub"
        >
          <Github className="w-4 h-4" />
          <span className="hidden md:inline text-xs font-medium">GitHub</span>
          <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-70 transition-opacity -ml-0.5" />
        </motion.a>

        {/* Dark Mode Toggle */}
        <motion.button
          onClick={onToggleDarkMode}
          className={cn(
            "relative p-2 rounded-lg transition-all duration-200 overflow-hidden",
            "bg-[var(--color-bg-tertiary)]/50 hover:bg-[var(--color-bg-hover)]",
            "border border-[var(--color-border)]/50 hover:border-[var(--color-border-hover)]",
            "group"
          )}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        >
          {/* Animated background */}
          <motion.div
            className={cn(
              "absolute inset-0 transition-opacity duration-300",
              darkMode
                ? "bg-gradient-to-br from-amber-500/20 to-orange-500/20 opacity-0 group-hover:opacity-100"
                : "bg-gradient-to-br from-indigo-500/20 to-purple-500/20 opacity-0 group-hover:opacity-100"
            )}
          />

          {/* Icon with rotation animation */}
          <motion.div
            animate={{ rotate: darkMode ? 0 : 180 }}
            transition={{ duration: 0.4, ease: "easeInOut" }}
          >
            {darkMode ? (
              <Sun className="relative w-[18px] h-[18px] text-[var(--color-text-secondary)] group-hover:text-amber-400 transition-colors duration-300" />
            ) : (
              <Moon className="relative w-[18px] h-[18px] text-[var(--color-text-secondary)] group-hover:text-[var(--color-accent)] transition-colors duration-300" />
            )}
          </motion.div>
        </motion.button>
      </div>
    </header>
  );
}
