import { useState, useCallback } from "react";
import {
  Upload,
  Clipboard,
  Plus,
  Trash2,
  X,
  FileText,
  CheckCircle2,
  AlertCircle,
  Globe,
  History,
  FileJson,
  FileSpreadsheet,
  Link2,
  Loader2,
  ChevronDown,
  AlertTriangle,
  Info,
  Copy,
  Sparkles,
  Database,
  Filter,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { open } from "@tauri-apps/plugin-dialog";
import { readTextFile } from "@tauri-apps/plugin-fs";

interface ImportSectionProps {
  onImportText: (content: string, proxyType: string) => Promise<number>;
  onImportCsv: (content: string) => Promise<number>;
  onImportJson: (content: string) => Promise<number>;
  onClearAll: () => void;
  totalProxies: number;
  isLoading: boolean;
}

type ImportTab = "file" | "paste" | "url" | "manual";
type ImportHistoryItem = {
  id: string;
  type: ImportTab;
  count: number;
  timestamp: Date;
  source: string;
};

const formatExamples = {
  text: `# Text format (one per line)
192.168.1.1:8080
10.0.0.1:3128
proxy.example.com:8080

# With authentication
192.168.1.1:8080:username:password
10.0.0.1:3128:user:pass123`,
  csv: `# CSV format
host,port,type,username,password
192.168.1.1,8080,http,,
10.0.0.1,3128,socks5,user,pass`,
  json: `# JSON format
[
  {"host": "192.168.1.1", "port": 8080, "proxyType": "http"},
  {"host": "10.0.0.1", "port": 3128, "proxyType": "socks5",
   "username": "user", "password": "pass"}
]`,
};

export function ImportSection({
  onImportText,
  onImportCsv,
  onImportJson,
  onClearAll,
  totalProxies,
  isLoading,
}: ImportSectionProps) {
  const [activeTab, setActiveTab] = useState<ImportTab>("file");
  const [proxyType, setProxyType] = useState("http");
  const [isDragging, setIsDragging] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    type: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);

  // URL import state
  const [urlInput, setUrlInput] = useState("");
  const [isFetchingUrl, setIsFetchingUrl] = useState(false);

  // Manual input state
  const [manualInput, setManualInput] = useState("");

  // Paste state
  const [pasteInput, setPasteInput] = useState("");

  // Advanced options
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [autoDetectFormat, setAutoDetectFormat] = useState(true);
  const [validateOnImport, setValidateOnImport] = useState(true);

  // Import history
  const [importHistory, setImportHistory] = useState<ImportHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // Format help
  const [showFormatHelp, setShowFormatHelp] = useState(false);
  const [selectedFormatHelp, setSelectedFormatHelp] = useState<"text" | "csv" | "json">("text");

  const addToHistory = useCallback((type: ImportTab, count: number, source: string) => {
    const newItem: ImportHistoryItem = {
      id: Date.now().toString(),
      type,
      count,
      timestamp: new Date(),
      source,
    };
    setImportHistory((prev) => [newItem, ...prev].slice(0, 10)); // Keep last 10
  }, []);

  const showNotification = useCallback((type: "success" | "error" | "warning" | "info", message: string, duration = 3000) => {
    setImportStatus({ type, message });
    setTimeout(() => setImportStatus(null), duration);
  }, []);

  // Auto-detect format from content
  const detectFormat = useCallback((content: string): "text" | "csv" | "json" => {
    const trimmed = content.trim();

    // Check for JSON
    if ((trimmed.startsWith("[") && trimmed.endsWith("]")) ||
        (trimmed.startsWith("{") && trimmed.endsWith("}"))) {
      try {
        JSON.parse(trimmed);
        return "json";
      } catch {
        // Not valid JSON
      }
    }

    // Check for CSV (has commas and consistent column count)
    const lines = trimmed.split("\n").filter(l => l.trim() && !l.startsWith("#"));
    if (lines.length > 0) {
      const firstLineCommas = (lines[0].match(/,/g) || []).length;
      if (firstLineCommas >= 1) {
        const allHaveSameCommas = lines.every(
          (line) => (line.match(/,/g) || []).length === firstLineCommas
        );
        if (allHaveSameCommas) {
          return "csv";
        }
      }
    }

    return "text";
  }, []);

  // Process content with optional duplicate removal
  const processContent = useCallback(async (
    content: string,
    format: "text" | "csv" | "json",
    source: string
  ): Promise<number> => {
    let count = 0;

    try {
      if (format === "json") {
        count = await onImportJson(content);
      } else if (format === "csv") {
        count = await onImportCsv(content);
      } else {
        count = await onImportText(content, proxyType);
      }

      if (count > 0) {
        addToHistory(activeTab, count, source);
        showNotification("success", `Successfully imported ${count} proxies`);
      } else {
        showNotification("warning", "No valid proxies found in the content");
      }

      return count;
    } catch (error) {
      showNotification("error", `Import failed: ${error}`);
      throw error;
    }
  }, [onImportJson, onImportCsv, onImportText, proxyType, activeTab, addToHistory, showNotification]);

  const handleFileImport = useCallback(async () => {
    try {
      const selected = await open({
        multiple: true,
        filters: [
          {
            name: "Proxy Files",
            extensions: ["txt", "csv", "json", "list", "conf"],
          },
          {
            name: "Text Files",
            extensions: ["txt", "list", "conf"],
          },
          {
            name: "CSV Files",
            extensions: ["csv"],
          },
          {
            name: "JSON Files",
            extensions: ["json"],
          },
          {
            name: "All Files",
            extensions: ["*"],
          },
        ],
      });

      if (selected) {
        const files = Array.isArray(selected) ? selected : [selected];
        let totalCount = 0;

        for (const file of files) {
          const content = await readTextFile(file);
          const ext = file.split(".").pop()?.toLowerCase();

          let format: "text" | "csv" | "json" = "text";
          if (autoDetectFormat) {
            format = detectFormat(content);
          } else if (ext === "csv") {
            format = "csv";
          } else if (ext === "json") {
            format = "json";
          }

          const count = await processContent(content, format, file.split(/[/\\]/).pop() || file);
          totalCount += count;
        }

        if (files.length > 1) {
          showNotification("success", `Imported ${totalCount} proxies from ${files.length} files`);
        }
      }
    } catch (error) {
      showNotification("error", `File import failed: ${error}`);
    }
  }, [autoDetectFormat, detectFormat, processContent, showNotification]);

  const handlePasteSubmit = useCallback(async () => {
    if (!pasteInput.trim()) {
      showNotification("warning", "Please paste some proxy data first");
      return;
    }

    try {
      const format = autoDetectFormat ? detectFormat(pasteInput) : "text";
      await processContent(pasteInput, format, "Clipboard paste");
      setPasteInput("");
    } catch (error) {
      // Error already handled in processContent
    }
  }, [pasteInput, autoDetectFormat, detectFormat, processContent, showNotification]);

  // SSRF protection: Check if hostname is a private/local IP
  const isPrivateOrLocalHost = useCallback((hostname: string): boolean => {
    // Block localhost variations
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
      return true;
    }

    // Block common private hostname patterns
    if (hostname.endsWith(".local") || hostname.endsWith(".internal") || hostname.endsWith(".localhost")) {
      return true;
    }

    // Check for private IP ranges
    const ipv4Match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const [, a, b] = ipv4Match.map(Number);
      // 10.x.x.x
      if (a === 10) return true;
      // 172.16.x.x - 172.31.x.x
      if (a === 172 && b >= 16 && b <= 31) return true;
      // 192.168.x.x
      if (a === 192 && b === 168) return true;
      // 169.254.x.x (link-local)
      if (a === 169 && b === 254) return true;
      // 0.x.x.x
      if (a === 0) return true;
    }

    return false;
  }, []);

  const handleUrlImport = useCallback(async () => {
    if (!urlInput.trim()) {
      showNotification("warning", "Please enter a URL");
      return;
    }

    // Basic URL validation
    let url = urlInput.trim();
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = "https://" + url;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      showNotification("error", "Invalid URL format");
      return;
    }

    // SSRF protection: Block requests to private/local networks
    if (isPrivateOrLocalHost(parsedUrl.hostname)) {
      showNotification("error", "Cannot fetch from local or private network addresses");
      return;
    }

    setIsFetchingUrl(true);
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const content = await response.text();
      const format = autoDetectFormat ? detectFormat(content) : "text";
      await processContent(content, format, url);
      setUrlInput("");
    } catch (error) {
      if (error instanceof TypeError && error.message.includes("fetch")) {
        showNotification("error", "Network error - CORS may be blocking the request. Try downloading the file manually.");
      } else {
        showNotification("error", `Failed to fetch: ${error}`);
      }
    } finally {
      setIsFetchingUrl(false);
    }
  }, [urlInput, autoDetectFormat, detectFormat, processContent, showNotification, isPrivateOrLocalHost]);

  const handleManualSubmit = useCallback(async () => {
    if (!manualInput.trim()) {
      showNotification("warning", "Please enter some proxies");
      return;
    }

    try {
      const format = autoDetectFormat ? detectFormat(manualInput) : "text";
      await processContent(manualInput, format, "Manual input");
      setManualInput("");
    } catch (error) {
      // Error already handled
    }
  }, [manualInput, autoDetectFormat, detectFormat, processContent, showNotification]);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const files = Array.from(e.dataTransfer.files);
      if (files.length === 0) return;

      let totalCount = 0;

      for (const file of files) {
        try {
          const content = await file.text();
          const ext = file.name.split(".").pop()?.toLowerCase();

          let format: "text" | "csv" | "json" = "text";
          if (autoDetectFormat) {
            format = detectFormat(content);
          } else if (ext === "csv") {
            format = "csv";
          } else if (ext === "json") {
            format = "json";
          }

          const count = await processContent(content, format, file.name);
          totalCount += count;
        } catch (error) {
          showNotification("error", `Failed to import ${file.name}: ${error}`);
        }
      }

      if (files.length > 1 && totalCount > 0) {
        showNotification("success", `Imported ${totalCount} proxies from ${files.length} files`);
      }
    },
    [autoDetectFormat, detectFormat, processContent, showNotification]
  );

  const handleQuickPaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        const format = autoDetectFormat ? detectFormat(text) : "text";
        await processContent(text, format, "Quick paste");
      } else {
        showNotification("warning", "Clipboard is empty");
      }
    } catch (error) {
      showNotification("error", "Failed to read clipboard. Try using the Paste tab.");
    }
  }, [autoDetectFormat, detectFormat, processContent, showNotification]);

  const tabs: { id: ImportTab; label: string; icon: React.ReactNode }[] = [
    { id: "file", label: "File", icon: <Upload className="w-4 h-4" /> },
    { id: "paste", label: "Paste", icon: <Clipboard className="w-4 h-4" /> },
    { id: "url", label: "URL", icon: <Globe className="w-4 h-4" /> },
    { id: "manual", label: "Manual", icon: <Plus className="w-4 h-4" /> },
  ];

  return (
    <div
      className={cn(
        "relative rounded-xl border transition-all duration-300 overflow-hidden",
        "bg-[var(--color-bg-secondary)]",
        "border-[var(--color-border)]",
        "shadow-sm",
        isDragging && "border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/20"
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-[var(--color-border)]/50 bg-[var(--color-bg-tertiary)]/30">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="p-1 sm:p-1.5 rounded-lg bg-gradient-to-br from-[var(--color-accent)]/15 to-purple-500/15">
            <Database className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--color-accent)]" />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)]">Import Proxies</h2>
            <p className="text-[10px] sm:text-[11px] text-[var(--color-text-muted)]">
              {totalProxies > 0 ? `${totalProxies.toLocaleString()} loaded` : "No proxies"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Quick Actions */}
          <button
            onClick={handleQuickPaste}
            disabled={isLoading}
            className={cn(
              "flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-medium transition-all duration-200",
              "bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-hover)]",
              "border border-[var(--color-border)] hover:border-[var(--color-border-hover)]",
              "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]",
              "active:scale-[0.98]",
              isLoading && "opacity-50 cursor-not-allowed"
            )}
            title="Quick paste from clipboard"
          >
            <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Quick Paste</span>
            <span className="sm:hidden">Paste</span>
          </button>

          {/* History Button */}
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={cn(
              "p-1.5 sm:p-2 rounded-lg sm:rounded-xl transition-all duration-200",
              "bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-hover)]",
              "border border-[var(--color-border)] hover:border-[var(--color-border-hover)]",
              "active:scale-95",
              showHistory && "border-[var(--color-accent)] bg-[var(--color-accent)]/10"
            )}
            title="Import history"
          >
            <History className={cn(
              "w-3.5 h-3.5 sm:w-4 sm:h-4 transition-colors",
              showHistory ? "text-[var(--color-accent)]" : "text-[var(--color-text-secondary)]"
            )} />
          </button>

          {/* Format Help */}
          <button
            onClick={() => setShowFormatHelp(!showFormatHelp)}
            className={cn(
              "p-1.5 sm:p-2 rounded-lg sm:rounded-xl transition-all duration-200",
              "bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-hover)]",
              "border border-[var(--color-border)] hover:border-[var(--color-border-hover)]",
              "active:scale-95",
              showFormatHelp && "border-[var(--color-accent)] bg-[var(--color-accent)]/10"
            )}
            title="Format examples"
          >
            <Info className={cn(
              "w-3.5 h-3.5 sm:w-4 sm:h-4 transition-colors",
              showFormatHelp ? "text-[var(--color-accent)]" : "text-[var(--color-text-secondary)]"
            )} />
          </button>

          {/* Clear All */}
          {totalProxies > 0 && (
            <button
              onClick={onClearAll}
              className={cn(
                "flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-medium transition-all duration-200",
                "bg-[var(--color-error)]/10 hover:bg-[var(--color-error)]/20",
                "border border-[var(--color-error)]/20 hover:border-[var(--color-error)]/40",
                "text-[var(--color-error)]",
                "active:scale-[0.98]"
              )}
            >
              <Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Clear All</span>
              <span className="sm:hidden">Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Import History Panel */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 py-3 border-b border-[var(--color-border)]/50 bg-[var(--color-bg-tertiary)]/20">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[var(--color-text-muted)]">Recent Imports</span>
                {importHistory.length > 0 && (
                  <button
                    onClick={() => setImportHistory([])}
                    className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-error)] transition-colors"
                  >
                    Clear History
                  </button>
                )}
              </div>
              {importHistory.length === 0 ? (
                <p className="text-xs text-[var(--color-text-muted)] py-2">No import history yet</p>
              ) : (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {importHistory.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--color-bg-tertiary)]/50 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        {item.type === "file" && <FileText className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />}
                        {item.type === "paste" && <Clipboard className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />}
                        {item.type === "url" && <Globe className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />}
                        {item.type === "manual" && <Plus className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />}
                        <span className="text-[var(--color-text-secondary)] truncate max-w-[200px]">{item.source}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[var(--color-success)] font-medium">+{item.count}</span>
                        <span className="text-[var(--color-text-muted)]">
                          {item.timestamp.toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Format Help Panel */}
      <AnimatePresence>
        {showFormatHelp && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 py-3 border-b border-[var(--color-border)]/50 bg-[var(--color-bg-tertiary)]/20">
              <div className="flex items-center gap-2 mb-3">
                {(["text", "csv", "json"] as const).map((format) => (
                  <button
                    key={format}
                    onClick={() => setSelectedFormatHelp(format)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                      selectedFormatHelp === format
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)]"
                    )}
                  >
                    {format.toUpperCase()}
                  </button>
                ))}
              </div>
              <div className="relative">
                <pre className="p-3 rounded-lg bg-[var(--color-bg-primary)] text-xs text-[var(--color-text-secondary)] font-mono overflow-x-auto">
                  {formatExamples[selectedFormatHelp]}
                </pre>
                <button
                  onClick={() => navigator.clipboard.writeText(formatExamples[selectedFormatHelp])}
                  className="absolute top-2 right-2 p-1.5 rounded-md bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-hover)] transition-colors"
                  title="Copy example"
                >
                  <Copy className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tab Navigation */}
      <div className="flex flex-wrap items-center gap-1 px-3 sm:px-5 py-2 sm:py-3 border-b border-[var(--color-border)]/50">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-sm font-medium transition-all duration-200",
              activeTab === tab.id
                ? "bg-[var(--color-accent)] text-white shadow-lg shadow-[var(--color-accent)]/25"
                : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-tertiary)]"
            )}
          >
            <span className="[&>svg]:w-3 [&>svg]:h-3 sm:[&>svg]:w-4 sm:[&>svg]:h-4">{tab.icon}</span>
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}

        <div className="flex-1 min-w-[8px]" />

        {/* Proxy Type Selector */}
        <div className="relative">
          <select
            value={proxyType}
            onChange={(e) => setProxyType(e.target.value)}
            className={cn(
              "appearance-none px-2.5 sm:px-4 py-1.5 sm:py-2 pr-7 sm:pr-9 rounded-lg sm:rounded-xl text-[10px] sm:text-sm font-medium",
              "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
              "text-[var(--color-text-primary)]",
              "focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20",
              "cursor-pointer transition-all duration-200",
              "hover:border-[var(--color-border-hover)]"
            )}
          >
            <option value="http">HTTP</option>
            <option value="https">HTTPS</option>
            <option value="socks4">SOCKS4</option>
            <option value="socks5">SOCKS5</option>
          </select>
          <ChevronDown className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-3 h-3 sm:w-4 sm:h-4 text-[var(--color-text-muted)] pointer-events-none" />
        </div>

        {/* Advanced Options Toggle */}
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={cn(
            "flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-medium transition-all duration-200",
            "bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-hover)]",
            "border border-[var(--color-border)] hover:border-[var(--color-border-hover)]",
            showAdvanced && "border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent)]"
          )}
        >
          <Filter className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          <span className="hidden sm:inline">Options</span>
        </button>
      </div>

      {/* Advanced Options Panel */}
      <AnimatePresence>
        {showAdvanced && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 py-3 border-b border-[var(--color-border)]/50 bg-[var(--color-bg-tertiary)]/20">
              <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={autoDetectFormat}
                    onChange={(e) => setAutoDetectFormat(e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--color-border)] bg-[var(--color-bg-primary)] cursor-pointer accent-[var(--color-accent)]"
                  />
                  <span className="text-xs text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)]">
                    Auto-detect format
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={removeDuplicates}
                    onChange={(e) => setRemoveDuplicates(e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--color-border)] bg-[var(--color-bg-primary)] cursor-pointer accent-[var(--color-accent)]"
                  />
                  <span className="text-xs text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)]">
                    Skip duplicates
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={validateOnImport}
                    onChange={(e) => setValidateOnImport(e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--color-border)] bg-[var(--color-bg-primary)] cursor-pointer accent-[var(--color-accent)]"
                  />
                  <span className="text-xs text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)]">
                    Validate format
                  </span>
                </label>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tab Content */}
      <div className="p-3 sm:p-5">
        <AnimatePresence mode="wait">
          {/* File Tab */}
          {activeTab === "file" && (
            <motion.div
              key="file"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <div
                onClick={handleFileImport}
                className={cn(
                  "flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed cursor-pointer transition-all duration-200",
                  "border-[var(--color-border)] hover:border-[var(--color-accent)]",
                  "bg-[var(--color-bg-tertiary)]/30 hover:bg-[var(--color-accent)]/5",
                  isLoading && "opacity-50 cursor-not-allowed"
                )}
              >
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[var(--color-accent)]/20 to-purple-500/20 mb-4">
                  <Upload className="w-8 h-8 text-[var(--color-accent)]" />
                </div>
                <p className="text-sm font-medium text-[var(--color-text-primary)] mb-1">
                  Click to browse or drag files here
                </p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Supports TXT, CSV, JSON, LIST, CONF files
                </p>
                <div className="flex items-center gap-2 mt-4">
                  <FileText className="w-4 h-4 text-[var(--color-text-muted)]" />
                  <FileSpreadsheet className="w-4 h-4 text-[var(--color-text-muted)]" />
                  <FileJson className="w-4 h-4 text-[var(--color-text-muted)]" />
                </div>
              </div>
            </motion.div>
          )}

          {/* Paste Tab */}
          {activeTab === "paste" && (
            <motion.div
              key="paste"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <textarea
                value={pasteInput}
                onChange={(e) => setPasteInput(e.target.value)}
                placeholder="Paste your proxy list here...&#10;&#10;Supported formats:&#10;• ip:port&#10;• ip:port:user:pass&#10;• CSV with headers&#10;• JSON array"
                className={cn(
                  "w-full h-40 px-4 py-3 rounded-xl text-sm font-mono resize-none",
                  "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
                  "text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]",
                  "focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20",
                  "transition-all duration-200"
                )}
              />
              <div className="flex items-center justify-between mt-3">
                <span className="text-xs text-[var(--color-text-muted)]">
                  {pasteInput.split("\n").filter(l => l.trim()).length} lines
                </span>
                <button
                  onClick={handlePasteSubmit}
                  disabled={!pasteInput.trim() || isLoading}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200",
                    "bg-gradient-to-r from-[var(--color-accent)] to-purple-500",
                    "hover:from-[var(--color-accent-hover)] hover:to-purple-400",
                    "text-white shadow-lg shadow-[var(--color-accent)]/25",
                    "active:scale-[0.98]",
                    (!pasteInput.trim() || isLoading) && "opacity-50 cursor-not-allowed"
                  )}
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Import Proxies
                </button>
              </div>
            </motion.div>
          )}

          {/* URL Tab */}
          {activeTab === "url" && (
            <motion.div
              key="url"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <div className="space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)] mb-2">
                    <Link2 className="w-3.5 h-3.5" />
                    Proxy List URL
                  </label>
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.com/proxies.txt"
                    className={cn(
                      "w-full px-4 py-3 rounded-xl text-sm",
                      "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
                      "text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]",
                      "focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20",
                      "transition-all duration-200"
                    )}
                    onKeyDown={(e) => e.key === "Enter" && handleUrlImport()}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Note: CORS restrictions may prevent some URLs from loading</span>
                  </div>
                  <button
                    onClick={handleUrlImport}
                    disabled={!urlInput.trim() || isFetchingUrl}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200",
                      "bg-gradient-to-r from-[var(--color-accent)] to-purple-500",
                      "hover:from-[var(--color-accent-hover)] hover:to-purple-400",
                      "text-white shadow-lg shadow-[var(--color-accent)]/25",
                      "active:scale-[0.98]",
                      (!urlInput.trim() || isFetchingUrl) && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    {isFetchingUrl ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Globe className="w-4 h-4" />
                    )}
                    Fetch & Import
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* Manual Tab */}
          {activeTab === "manual" && (
            <motion.div
              key="manual"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex items-center gap-2 mb-3">
                <FileText className="w-4 h-4 text-[var(--color-text-muted)]" />
                <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                  Enter proxies (one per line)
                </span>
              </div>
              <textarea
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="192.168.1.1:8080&#10;10.0.0.1:3128:user:pass&#10;proxy.example.com:8080"
                className={cn(
                  "w-full h-40 px-4 py-3 rounded-xl text-sm font-mono resize-none",
                  "bg-[var(--color-bg-tertiary)] border border-[var(--color-border)]",
                  "text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)]",
                  "focus:outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/20",
                  "transition-all duration-200"
                )}
              />
              <div className="flex items-center justify-between mt-3">
                <span className="text-xs text-[var(--color-text-muted)]">
                  Format: ip:port or ip:port:user:pass
                </span>
                <button
                  onClick={handleManualSubmit}
                  disabled={!manualInput.trim() || isLoading}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200",
                    "bg-gradient-to-r from-[var(--color-accent)] to-purple-500",
                    "hover:from-[var(--color-accent-hover)] hover:to-purple-400",
                    "text-white shadow-lg shadow-[var(--color-accent)]/25",
                    "active:scale-[0.98]",
                    (!manualInput.trim() || isLoading) && "opacity-50 cursor-not-allowed"
                  )}
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Add Proxies
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Status Message */}
      <AnimatePresence>
        {importStatus && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-4 left-4 right-4"
          >
            <div
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium backdrop-blur-sm",
                importStatus.type === "success" &&
                  "bg-[var(--color-success)]/10 text-[var(--color-success)] border border-[var(--color-success)]/20",
                importStatus.type === "error" &&
                  "bg-[var(--color-error)]/10 text-[var(--color-error)] border border-[var(--color-error)]/20",
                importStatus.type === "warning" &&
                  "bg-[var(--color-warning)]/10 text-[var(--color-warning)] border border-[var(--color-warning)]/20",
                importStatus.type === "info" &&
                  "bg-[var(--color-accent)]/10 text-[var(--color-accent)] border border-[var(--color-accent)]/20"
              )}
            >
              {importStatus.type === "success" && <CheckCircle2 className="w-4 h-4" />}
              {importStatus.type === "error" && <AlertCircle className="w-4 h-4" />}
              {importStatus.type === "warning" && <AlertTriangle className="w-4 h-4" />}
              {importStatus.type === "info" && <Info className="w-4 h-4" />}
              {importStatus.message}
              <button
                onClick={() => setImportStatus(null)}
                className="ml-auto p-1 hover:bg-white/10 rounded transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Drop Zone Indicator */}
      <AnimatePresence>
        {isDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--color-bg-primary)]/90 backdrop-blur-sm z-20"
          >
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="p-6 rounded-3xl bg-gradient-to-br from-[var(--color-accent)]/20 to-purple-500/20 mb-4"
            >
              <Upload className="w-16 h-16 text-[var(--color-accent)]" />
            </motion.div>
            <p className="text-xl font-semibold text-[var(--color-text-primary)] mb-2">
              Drop files to import
            </p>
            <p className="text-sm text-[var(--color-text-muted)]">
              TXT, CSV, JSON, LIST, CONF supported
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
