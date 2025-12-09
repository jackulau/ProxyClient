import { useState, useMemo, useRef, memo, useCallback } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  Search,
  Download,
  Filter,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Circle,
  Copy,
  Trash2,
  ChevronUp,
  ChevronDown,
  Inbox,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn, formatLatency } from "@/lib/utils";
import type { Proxy, ProxyStatus } from "@/types/proxy";

interface ProxyTableProps {
  proxies: Proxy[];
  onDelete: (ids: string[]) => void;
  onExport: (format: string) => void;
  isTesting: boolean;
}

type SortField = "host" | "port" | "proxyType" | "status" | "latency" | "country";
type SortDirection = "asc" | "desc";

const StatusIcon = memo(function StatusIcon({ status }: { status: ProxyStatus }) {
  switch (status) {
    case "working":
      return <CheckCircle className="w-3.5 h-3.5" />;
    case "slow":
      return <AlertTriangle className="w-3.5 h-3.5" />;
    case "failed":
      return <XCircle className="w-3.5 h-3.5" />;
    case "testing":
      return (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      );
    default:
      return <Circle className="w-3.5 h-3.5" />;
  }
});

const STATUS_CONFIG: Record<ProxyStatus, { label: string; classes: string }> = {
  working: {
    label: "Working",
    classes: "bg-[var(--color-success)]/10 text-[var(--color-success)] border-[var(--color-success)]/20"
  },
  slow: {
    label: "Slow",
    classes: "bg-[var(--color-warning)]/10 text-[var(--color-warning)] border-[var(--color-warning)]/20"
  },
  failed: {
    label: "Failed",
    classes: "bg-[var(--color-error)]/10 text-[var(--color-error)] border-[var(--color-error)]/20"
  },
  testing: {
    label: "Testing",
    classes: "bg-blue-500/10 text-blue-500 border-blue-500/20"
  },
  untested: {
    label: "Untested",
    classes: "bg-[var(--color-text-muted)]/10 text-[var(--color-text-muted)] border-[var(--color-text-muted)]/20"
  },
};

const StatusBadge = memo(function StatusBadge({ status }: { status: ProxyStatus }) {
  const { label, classes } = STATUS_CONFIG[status];

  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md sm:rounded-lg text-[9px] sm:text-[11px] font-semibold border uppercase tracking-wide whitespace-nowrap",
      classes
    )}>
      <StatusIcon status={status} />
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
});

interface ProxyRowProps {
  proxy: Proxy;
  isSelected: boolean;
  onSelect: (id: string) => void;
  style: React.CSSProperties;
}

const ProxyRow = memo(function ProxyRow({ proxy, isSelected, onSelect, style }: ProxyRowProps) {
  const handleRowClick = useCallback(() => {
    onSelect(proxy.id);
  }, [onSelect, proxy.id]);

  const handleCheckboxClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
  }, []);

  const handleCheckboxChange = useCallback(() => {
    onSelect(proxy.id);
  }, [onSelect, proxy.id]);

  return (
    <div
      style={style}
      className={cn(
        "grid grid-cols-[36px_minmax(100px,1fr)_60px_70px_90px_80px_50px] sm:grid-cols-[40px_minmax(120px,1fr)_70px_80px_100px_90px_60px] lg:grid-cols-[40px_minmax(150px,1fr)_80px_90px_110px_100px_70px] gap-1 sm:gap-2 px-2 sm:px-4 items-center",
        "border-b border-[var(--color-border)]/30",
        "transition-all duration-150 cursor-pointer",
        isSelected
          ? "bg-[var(--color-accent)]/5 hover:bg-[var(--color-accent)]/10"
          : "hover:bg-[var(--color-bg-tertiary)]/50"
      )}
      onClick={handleRowClick}
    >
      <div className="flex items-center justify-center" onClick={handleCheckboxClick}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={handleCheckboxChange}
          className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded border-[var(--color-border)] bg-[var(--color-bg-primary)] cursor-pointer accent-[var(--color-accent)]"
        />
      </div>
      <div className="text-xs sm:text-sm text-[var(--color-text-primary)] font-mono truncate font-medium min-w-0">
        {proxy.host}
      </div>
      <div className="text-xs sm:text-sm text-[var(--color-text-secondary)] font-mono truncate">
        {proxy.port}
      </div>
      <div className="text-[10px] sm:text-xs text-[var(--color-text-muted)] font-medium uppercase tracking-wide truncate">
        {proxy.proxyType}
      </div>
      <div className="min-w-0">
        <StatusBadge status={proxy.status} />
      </div>
      <div className={cn(
        "text-xs sm:text-sm font-mono font-medium tabular-nums truncate",
        proxy.latency && proxy.latency > 2000
          ? "text-[var(--color-warning)]"
          : proxy.latency
          ? "text-[var(--color-success)]"
          : "text-[var(--color-text-muted)]"
      )}>
        {formatLatency(proxy.latency)}
      </div>
      <div className="text-xs sm:text-sm text-[var(--color-text-muted)] truncate">
        {proxy.country || "--"}
      </div>
    </div>
  );
});

export function ProxyTable({ proxies, onDelete, onExport, isTesting }: ProxyTableProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<SortField>("host");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const parentRef = useRef<HTMLDivElement>(null);

  // Filter and sort proxies
  const filteredProxies = useMemo(() => {
    let result = [...proxies];

    // Search filter
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.host.toLowerCase().includes(searchLower) ||
          p.port.toString().includes(search)
      );
    }

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter((p) => p.status === statusFilter);
    }

    // Type filter
    if (typeFilter !== "all") {
      result = result.filter((p) => p.proxyType === typeFilter);
    }

    // Sort
    result.sort((a, b) => {
      let aVal: string | number = "";
      let bVal: string | number = "";

      switch (sortField) {
        case "host":
          aVal = a.host;
          bVal = b.host;
          break;
        case "port":
          aVal = a.port;
          bVal = b.port;
          break;
        case "proxyType":
          aVal = a.proxyType;
          bVal = b.proxyType;
          break;
        case "status":
          aVal = a.status;
          bVal = b.status;
          break;
        case "latency":
          aVal = a.latency ?? Infinity;
          bVal = b.latency ?? Infinity;
          break;
        case "country":
          aVal = a.country ?? "";
          bVal = b.country ?? "";
          break;
      }

      if (aVal < bVal) return sortDirection === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

    return result;
  }, [proxies, search, statusFilter, typeFilter, sortField, sortDirection]);

  // Virtual scrolling
  const virtualizer = useVirtualizer({
    count: filteredProxies.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 48,
    overscan: 10,
  });

  const handleSort = useCallback((field: SortField) => {
    setSortField((prevField) => {
      if (prevField === field) {
        setSortDirection((prev) => prev === "asc" ? "desc" : "asc");
        return prevField;
      }
      setSortDirection("asc");
      return field;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      if (prev.size === filteredProxies.length) {
        return new Set();
      }
      return new Set(filteredProxies.map((p) => p.id));
    });
  }, [filteredProxies]);

  const handleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const newSelected = new Set(prev);
      if (newSelected.has(id)) {
        newSelected.delete(id);
      } else {
        newSelected.add(id);
      }
      return newSelected;
    });
  }, []);

  const handleCopySelected = useCallback(async () => {
    try {
      const selectedProxies = filteredProxies.filter((p) => selectedIds.has(p.id));
      const text = selectedProxies.map((p) => `${p.host}:${p.port}`).join("\n");
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error("Failed to copy to clipboard:", error);
    }
  }, [filteredProxies, selectedIds]);

  const handleDeleteSelected = useCallback(() => {
    onDelete(Array.from(selectedIds));
    setSelectedIds(new Set());
  }, [onDelete, selectedIds]);

  const SortHeader = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <button
      onClick={() => handleSort(field)}
      className="flex items-center gap-1 hover:text-[var(--color-text-primary)] transition-colors"
    >
      {children}
      {sortField === field && (
        sortDirection === "asc" ? (
          <ChevronUp className="w-3 h-3" />
        ) : (
          <ChevronDown className="w-3 h-3" />
        )
      )}
    </button>
  );

  return (
    <div className="flex flex-col h-full rounded-xl border bg-[var(--color-bg-secondary)] border-[var(--color-border)] overflow-hidden shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 p-2 sm:p-3 border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
        {/* Search */}
        <div className="relative flex-1 min-w-[140px] sm:min-w-[180px]">
          <Search className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--color-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            className={cn(
              "w-full pl-8 sm:pl-9 pr-2 sm:pr-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm",
              "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
              "text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]",
              "focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20",
              "transition-all duration-200 hover:border-[var(--color-border-hover)]"
            )}
          />
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:py-2 rounded-lg bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] hover:border-[var(--color-border-hover)] transition-colors">
            <Filter className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--color-text-muted)]" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={cn(
                "bg-transparent text-xs sm:text-sm text-[var(--color-text-primary)]",
                "focus:outline-none cursor-pointer"
              )}
            >
              <option value="all">All Status</option>
              <option value="working">Working</option>
              <option value="slow">Slow</option>
              <option value="failed">Failed</option>
              <option value="untested">Untested</option>
              <option value="testing">Testing</option>
            </select>
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className={cn(
              "px-2 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm",
              "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
              "text-[var(--color-text-primary)]",
              "focus:outline-none focus:border-[var(--color-accent)]",
              "cursor-pointer hover:border-[var(--color-border-hover)] transition-colors"
            )}
          >
            <option value="all">All Types</option>
            <option value="http">HTTP</option>
            <option value="https">HTTPS</option>
            <option value="socks4">SOCKS4</option>
            <option value="socks5">SOCKS5</option>
          </select>
        </div>

        {/* Actions */}
        <AnimatePresence>
          {selectedIds.size > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/20"
            >
              <span className="text-sm font-medium text-[var(--color-accent)]">
                {selectedIds.size} selected
              </span>
              <div className="w-px h-4 bg-[var(--color-accent)]/20" />
              <button
                onClick={handleCopySelected}
                className={cn(
                  "p-1.5 rounded-lg transition-all",
                  "hover:bg-[var(--color-accent)]/20",
                  "active:scale-95"
                )}
                title="Copy selected"
              >
                <Copy className="w-4 h-4 text-[var(--color-accent)]" />
              </button>
              <button
                onClick={handleDeleteSelected}
                className={cn(
                  "p-1.5 rounded-lg transition-all",
                  "hover:bg-[var(--color-error)]/20",
                  "active:scale-95"
                )}
                title="Delete selected"
              >
                <Trash2 className="w-4 h-4 text-[var(--color-error)]" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Export */}
        <div className="flex items-center gap-2 ml-auto shrink-0">
          <button
            onClick={() => onExport("txt")}
            disabled={filteredProxies.filter(p => p.status === "working" || p.status === "slow").length === 0}
            className={cn(
              "flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-medium transition-all duration-200",
              "bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-hover)]",
              "border border-[var(--color-border)] hover:border-[var(--color-border-hover)]",
              "text-[var(--color-text-primary)]",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "active:scale-[0.98]"
            )}
          >
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Export Working</span>
            <span className="sm:hidden">Export</span>
          </button>
        </div>
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-[36px_minmax(100px,1fr)_60px_70px_90px_80px_50px] sm:grid-cols-[40px_minmax(120px,1fr)_70px_80px_100px_90px_60px] lg:grid-cols-[40px_minmax(150px,1fr)_80px_90px_110px_100px_70px] gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 border-b border-[var(--color-border)] text-[9px] sm:text-[10px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider bg-[var(--color-bg-tertiary)]/50">
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            checked={selectedIds.size === filteredProxies.length && filteredProxies.length > 0}
            onChange={handleSelectAll}
            className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded border-[var(--color-border)] bg-[var(--color-bg-primary)] cursor-pointer accent-[var(--color-accent)]"
          />
        </div>
        <SortHeader field="host">Proxy</SortHeader>
        <SortHeader field="port">Port</SortHeader>
        <SortHeader field="proxyType">Type</SortHeader>
        <SortHeader field="status">Status</SortHeader>
        <SortHeader field="latency">Latency</SortHeader>
        <SortHeader field="country">Country</SortHeader>
      </div>

      {/* Table Body with Virtual Scrolling */}
      <div
        ref={parentRef}
        className="flex-1 overflow-auto"
      >
        {filteredProxies.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center h-full py-20"
          >
            {/* Animated icon container */}
            <motion.div
              className="relative mb-6"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--color-accent)]/20 to-purple-500/20 rounded-3xl blur-2xl" />
              <div className="relative p-6 rounded-3xl bg-gradient-to-br from-[var(--color-bg-tertiary)] to-[var(--color-bg-hover)] border border-[var(--color-border)]">
                <Inbox className="w-10 h-10 text-[var(--color-text-muted)]" strokeWidth={1.5} />
              </div>
            </motion.div>

            <h3 className="text-lg font-semibold text-[var(--color-text-primary)] mb-2">
              {proxies.length === 0 ? "No proxies loaded" : "No results found"}
            </h3>
            <p className="text-sm text-[var(--color-text-muted)] text-center max-w-xs mb-6">
              {proxies.length === 0
                ? "Import proxies from a file, paste them, or enter them manually to begin testing."
                : "Try adjusting your search or filter criteria to find what you're looking for."}
            </p>

            {proxies.length === 0 && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
                  <span className="font-medium text-[var(--color-text-secondary)]">Tip:</span>
                  Drag & drop files anywhere to import
                </div>
              </div>
            )}
          </motion.div>
        ) : (
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const proxy = filteredProxies[virtualRow.index];
              const isSelected = selectedIds.has(proxy.id);
              return (
                <ProxyRow
                  key={proxy.id}
                  proxy={proxy}
                  isSelected={isSelected}
                  onSelect={handleSelect}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--color-border)] bg-[var(--color-bg-tertiary)]/50">
        <div className="text-[11px] text-[var(--color-text-muted)]">
          Showing <span className="font-medium text-[var(--color-text-secondary)]">{filteredProxies.length.toLocaleString()}</span> of <span className="font-medium text-[var(--color-text-secondary)]">{proxies.length.toLocaleString()}</span> proxies
        </div>
        {isTesting && (
          <div className="flex items-center gap-1.5 text-[11px] text-blue-500">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Testing in progress...</span>
          </div>
        )}
      </div>
    </div>
  );
}
