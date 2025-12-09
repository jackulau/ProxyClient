export type ProxyType = "http" | "https" | "socks4" | "socks5";
export type ProxyStatus = "untested" | "testing" | "working" | "slow" | "failed";
export type AnonymityLevel = "transparent" | "anonymous" | "elite";

export interface Proxy {
  id: string;
  host: string;
  port: number;
  proxyType: ProxyType;
  username?: string;
  password?: string;
  status: ProxyStatus;
  latency?: number;
  country?: string;
  anonymity?: AnonymityLevel;
  lastTested?: string;
  errorMessage?: string;
}

export interface TestConfig {
  targetUrl: string;
  timeout: number;
  threads: number;
  retryFailed: boolean;
}

export interface TestResult {
  proxyId: string;
  status: ProxyStatus;
  latency?: number;
  country?: string;
  anonymity?: AnonymityLevel;
  errorMessage?: string;
}

export interface ProxyStats {
  total: number;
  working: number;
  slow: number;
  failed: number;
  untested: number;
  testing: number;
  avgLatency?: number;
}

export const DEFAULT_CONFIG: TestConfig = {
  targetUrl: "https://www.google.com",
  timeout: 10000,
  threads: 50,
  retryFailed: false,
};
