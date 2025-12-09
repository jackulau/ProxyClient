use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ProxyType {
    Http,
    Https,
    Socks4,
    Socks5,
}

impl Default for ProxyType {
    fn default() -> Self {
        ProxyType::Http
    }
}

impl std::fmt::Display for ProxyType {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ProxyType::Http => write!(f, "HTTP"),
            ProxyType::Https => write!(f, "HTTPS"),
            ProxyType::Socks4 => write!(f, "SOCKS4"),
            ProxyType::Socks5 => write!(f, "SOCKS5"),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ProxyStatus {
    Untested,
    Testing,
    Working,
    Slow,
    Failed,
}

impl Default for ProxyStatus {
    fn default() -> Self {
        ProxyStatus::Untested
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum AnonymityLevel {
    Transparent,
    Anonymous,
    Elite,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Proxy {
    pub id: String,
    pub host: String,
    pub port: u16,
    #[serde(rename = "proxyType")]
    pub proxy_type: ProxyType,
    pub username: Option<String>,
    pub password: Option<String>,
    pub status: ProxyStatus,
    pub latency: Option<u32>,
    pub country: Option<String>,
    pub anonymity: Option<AnonymityLevel>,
    #[serde(rename = "lastTested")]
    pub last_tested: Option<String>,
    #[serde(rename = "errorMessage")]
    pub error_message: Option<String>,
}

impl Proxy {
    pub fn new(host: String, port: u16, proxy_type: ProxyType) -> Self {
        Self {
            id: Uuid::new_v4().to_string(),
            host,
            port,
            proxy_type,
            username: None,
            password: None,
            status: ProxyStatus::Untested,
            latency: None,
            country: None,
            anonymity: None,
            last_tested: None,
            error_message: None,
        }
    }

    pub fn with_auth(mut self, username: String, password: String) -> Self {
        self.username = Some(username);
        self.password = Some(password);
        self
    }

    pub fn address(&self) -> String {
        format!("{}:{}", self.host, self.port)
    }

    pub fn proxy_url(&self) -> String {
        let scheme = match self.proxy_type {
            ProxyType::Http | ProxyType::Https => "http",
            ProxyType::Socks4 => "socks4",
            ProxyType::Socks5 => "socks5",
        };

        match (&self.username, &self.password) {
            (Some(user), Some(pass)) => {
                format!("{}://{}:{}@{}:{}", scheme, user, pass, self.host, self.port)
            }
            _ => format!("{}://{}:{}", scheme, self.host, self.port),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TestConfig {
    #[serde(rename = "targetUrl")]
    pub target_url: String,
    pub timeout: u32,
    pub threads: u32,
    #[serde(rename = "retryFailed")]
    pub retry_failed: bool,
    /// Whether to accept invalid SSL certificates (default: true for proxy testing)
    #[serde(rename = "acceptInvalidCerts", default = "default_accept_invalid_certs")]
    pub accept_invalid_certs: bool,
}

fn default_accept_invalid_certs() -> bool {
    true
}

impl Default for TestConfig {
    fn default() -> Self {
        Self {
            target_url: "https://www.google.com".to_string(),
            timeout: 10000,
            threads: 50,
            retry_failed: false,
            accept_invalid_certs: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TestResult {
    #[serde(rename = "proxyId")]
    pub proxy_id: String,
    pub status: ProxyStatus,
    pub latency: Option<u32>,
    pub country: Option<String>,
    pub anonymity: Option<AnonymityLevel>,
    #[serde(rename = "errorMessage")]
    pub error_message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProxyStats {
    pub total: usize,
    pub working: usize,
    pub slow: usize,
    pub failed: usize,
    pub untested: usize,
    pub testing: usize,
    #[serde(rename = "avgLatency")]
    pub avg_latency: Option<u32>,
}

impl ProxyStats {
    pub fn from_proxies(proxies: &[Proxy]) -> Self {
        let mut working = 0;
        let mut slow = 0;
        let mut failed = 0;
        let mut untested = 0;
        let mut testing = 0;
        let mut latency_sum: u64 = 0;
        let mut latency_count = 0;

        // Single pass through proxies
        for proxy in proxies {
            match proxy.status {
                ProxyStatus::Working => working += 1,
                ProxyStatus::Slow => slow += 1,
                ProxyStatus::Failed => failed += 1,
                ProxyStatus::Untested => untested += 1,
                ProxyStatus::Testing => testing += 1,
            }

            if let Some(latency) = proxy.latency {
                latency_sum += latency as u64;
                latency_count += 1;
            }
        }

        let avg_latency = if latency_count == 0 {
            None
        } else {
            Some((latency_sum / latency_count) as u32)
        };

        Self {
            total: proxies.len(),
            working,
            slow,
            failed,
            untested,
            testing,
            avg_latency,
        }
    }
}
