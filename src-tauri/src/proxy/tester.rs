use super::types::{AnonymityLevel, Proxy, ProxyStatus, TestConfig, TestResult};
use futures::stream::{self, StreamExt};
use reqwest::Client;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tokio::sync::Semaphore;
use tokio_util::sync::CancellationToken;

const SLOW_THRESHOLD_MS: u32 = 2000;

/// Sanitizes error messages to avoid exposing sensitive internal details
fn sanitize_error_message(error: &reqwest::Error) -> String {
    if error.is_timeout() {
        "Connection timed out".to_string()
    } else if error.is_connect() {
        "Connection refused".to_string()
    } else if error.is_request() {
        "Request failed".to_string()
    } else if error.is_body() {
        "Response body error".to_string()
    } else if error.is_decode() {
        "Response decode error".to_string()
    } else if error.is_redirect() {
        "Too many redirects".to_string()
    } else {
        // Generic message to avoid leaking internal details
        "Connection error".to_string()
    }
}

pub struct ProxyTester {
    config: TestConfig,
    base_client: Client,
}

impl ProxyTester {
    pub fn new(config: TestConfig) -> Self {
        let base_client = Client::builder()
            .timeout(Duration::from_millis(config.timeout as u64))
            .danger_accept_invalid_certs(config.accept_invalid_certs)
            .pool_max_idle_per_host(0) // Disable connection pooling for proxy client
            .tcp_nodelay(true)
            .build()
            .unwrap_or_else(|_| Client::new());

        Self { config, base_client }
    }

    pub async fn test_proxy(&self, proxy: &Proxy) -> TestResult {
        let start = Instant::now();

        let proxy_url = proxy.proxy_url();
        let reqwest_proxy = match reqwest::Proxy::all(&proxy_url) {
            Ok(p) => p,
            Err(e) => {
                return TestResult {
                    proxy_id: proxy.id.clone(),
                    status: ProxyStatus::Failed,
                    latency: None,
                    country: None,
                    anonymity: None,
                    error_message: Some(format!("Invalid proxy URL: {}", e)),
                };
            }
        };

        let test_client = match Client::builder()
            .proxy(reqwest_proxy)
            .timeout(Duration::from_millis(self.config.timeout as u64))
            .danger_accept_invalid_certs(self.config.accept_invalid_certs)
            .build()
        {
            Ok(c) => c,
            Err(_) => {
                return TestResult {
                    proxy_id: proxy.id.clone(),
                    status: ProxyStatus::Failed,
                    latency: None,
                    country: None,
                    anonymity: None,
                    error_message: Some("Failed to initialize connection".to_string()),
                };
            }
        };

        match test_client.get(&self.config.target_url).send().await {
            Ok(response) => {
                let latency = start.elapsed().as_millis() as u32;
                let status = if response.status().is_success() || response.status().is_redirection() {
                    if latency > SLOW_THRESHOLD_MS {
                        ProxyStatus::Slow
                    } else {
                        ProxyStatus::Working
                    }
                } else {
                    ProxyStatus::Failed
                };

                // Try to determine anonymity level from headers (simplified)
                let anonymity = Some(AnonymityLevel::Anonymous);

                TestResult {
                    proxy_id: proxy.id.clone(),
                    status,
                    latency: Some(latency),
                    country: None, // Could add GeoIP lookup here
                    anonymity,
                    error_message: None,
                }
            }
            Err(e) => {
                TestResult {
                    proxy_id: proxy.id.clone(),
                    status: ProxyStatus::Failed,
                    latency: None,
                    country: None,
                    anonymity: None,
                    error_message: Some(sanitize_error_message(&e)),
                }
            }
        }
    }

    pub async fn test_proxies(
        &self,
        proxies: Vec<Proxy>,
        app_handle: AppHandle,
        cancel_token: CancellationToken,
    ) -> Vec<TestResult> {
        let semaphore = Arc::new(Semaphore::new(self.config.threads as usize));
        let tester = Arc::new(self.clone());
        let app = Arc::new(app_handle);
        let token = Arc::new(cancel_token);

        let results: Vec<TestResult> = stream::iter(proxies)
            .map(|proxy| {
                let sem = semaphore.clone();
                let tester = tester.clone();
                let app = app.clone();
                let cancel = token.clone();

                async move {
                    // Check if cancelled before acquiring permit
                    if cancel.is_cancelled() {
                        return None;
                    }

                    let _permit = sem.acquire().await.unwrap();

                    // Check again after acquiring permit
                    if cancel.is_cancelled() {
                        return None;
                    }

                    // Emit testing status
                    let _ = app.emit("proxy-testing", &proxy.id);

                    // Use select to allow cancellation during the test
                    let result = tokio::select! {
                        _ = cancel.cancelled() => {
                            None
                        }
                        result = tester.test_proxy(&proxy) => {
                            Some(result)
                        }
                    };

                    if let Some(ref res) = result {
                        // Emit result
                        let _ = app.emit("proxy-result", res);
                    }

                    result
                }
            })
            .buffer_unordered(self.config.threads as usize)
            .filter_map(|r| async { r })
            .collect()
            .await;

        // Emit completion
        let _ = app.emit("testing-complete", ());

        results
    }
}

impl Clone for ProxyTester {
    fn clone(&self) -> Self {
        Self {
            config: self.config.clone(),
            base_client: self.base_client.clone(),
        }
    }
}

