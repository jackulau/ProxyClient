use crate::proxy::{Proxy, ProxyStats, ProxyStatus, ProxyTester, TestConfig, TestResult};
use parking_lot::RwLock;
use std::collections::HashMap;
use std::sync::Arc;
use tauri::{command, AppHandle, State};
use tokio_util::sync::CancellationToken;

pub struct AppState {
    pub proxies: RwLock<HashMap<String, Proxy>>,
    pub testing: RwLock<bool>,
    pub cancel_token: RwLock<Option<CancellationToken>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            proxies: RwLock::new(HashMap::new()),
            testing: RwLock::new(false),
            cancel_token: RwLock::new(None),
        }
    }
}

#[command]
pub fn add_proxies(state: State<'_, Arc<AppState>>, proxies: Vec<Proxy>) -> Result<usize, String> {
    let mut store = state.proxies.write();
    let count = proxies.len();

    for proxy in proxies {
        store.insert(proxy.id.clone(), proxy);
    }

    Ok(count)
}

#[command]
pub fn get_proxies(state: State<'_, Arc<AppState>>) -> Vec<Proxy> {
    let store = state.proxies.read();
    store.values().cloned().collect()
}

#[command]
pub fn get_proxy_stats(state: State<'_, Arc<AppState>>) -> ProxyStats {
    let store = state.proxies.read();
    let proxies: Vec<Proxy> = store.values().cloned().collect();
    ProxyStats::from_proxies(&proxies)
}

#[command]
pub fn clear_proxies(state: State<'_, Arc<AppState>>) -> Result<(), String> {
    let mut store = state.proxies.write();
    store.clear();
    Ok(())
}

#[command]
pub fn delete_proxies(state: State<'_, Arc<AppState>>, ids: Vec<String>) -> Result<usize, String> {
    let mut store = state.proxies.write();
    let mut deleted = 0;

    for id in ids {
        if store.remove(&id).is_some() {
            deleted += 1;
        }
    }

    Ok(deleted)
}

#[command]
pub fn update_proxy_status(
    state: State<'_, Arc<AppState>>,
    result: TestResult,
) -> Result<(), String> {
    let mut store = state.proxies.write();

    if let Some(proxy) = store.get_mut(&result.proxy_id) {
        proxy.status = result.status;
        proxy.latency = result.latency;
        proxy.country = result.country;
        proxy.anonymity = result.anonymity;
        proxy.error_message = result.error_message;
        proxy.last_tested = Some(chrono::Utc::now().to_rfc3339());
    }

    Ok(())
}

#[command]
pub async fn start_testing(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    config: TestConfig,
) -> Result<(), String> {
    // Check if already testing
    {
        let testing = state.testing.read();
        if *testing {
            return Err("Testing already in progress".to_string());
        }
    }

    // Set testing flag and create cancellation token
    let cancel_token = CancellationToken::new();
    {
        let mut testing = state.testing.write();
        *testing = true;
    }
    {
        let mut token = state.cancel_token.write();
        *token = Some(cancel_token.clone());
    }

    // Get proxies to test
    let proxies: Vec<Proxy> = {
        let mut store = state.proxies.write();
        store
            .values_mut()
            .filter(|p| p.status == ProxyStatus::Untested || p.status == ProxyStatus::Failed)
            .map(|p| {
                p.status = ProxyStatus::Testing;
                p.clone()
            })
            .collect()
    };

    if proxies.is_empty() {
        let mut testing = state.testing.write();
        *testing = false;
        let mut token = state.cancel_token.write();
        *token = None;
        return Err("No proxies to test".to_string());
    }

    let state_clone = state.inner().clone();
    let app_clone = app.clone();

    // Spawn testing task
    tauri::async_runtime::spawn(async move {
        let tester = ProxyTester::new(config);
        let results = tester.test_proxies(proxies, app_clone.clone(), cancel_token.clone()).await;

        // Update proxy states
        {
            let mut store = state_clone.proxies.write();
            for result in results {
                if let Some(proxy) = store.get_mut(&result.proxy_id) {
                    proxy.status = result.status;
                    proxy.latency = result.latency;
                    proxy.country = result.country;
                    proxy.anonymity = result.anonymity;
                    proxy.error_message = result.error_message;
                    proxy.last_tested = Some(chrono::Utc::now().to_rfc3339());
                }
            }
        }

        // Reset testing flag and clear token
        {
            let mut testing = state_clone.testing.write();
            *testing = false;
        }
        {
            let mut token = state_clone.cancel_token.write();
            *token = None;
        }
    });

    Ok(())
}

#[command]
pub fn stop_testing(state: State<'_, Arc<AppState>>) -> Result<(), String> {
    // Cancel the running task
    {
        let token = state.cancel_token.read();
        if let Some(cancel_token) = token.as_ref() {
            cancel_token.cancel();
        }
    }

    // Clear the token
    {
        let mut token = state.cancel_token.write();
        *token = None;
    }

    let mut testing = state.testing.write();
    *testing = false;

    // Reset testing status for proxies that were being tested
    let mut store = state.proxies.write();
    for proxy in store.values_mut() {
        if proxy.status == ProxyStatus::Testing {
            proxy.status = ProxyStatus::Untested;
        }
    }

    Ok(())
}

#[command]
pub fn is_testing(state: State<'_, Arc<AppState>>) -> bool {
    *state.testing.read()
}

#[command]
pub fn get_filtered_proxies(
    state: State<'_, Arc<AppState>>,
    status_filter: Option<String>,
    type_filter: Option<String>,
    search: Option<String>,
) -> Vec<Proxy> {
    let store = state.proxies.read();

    store
        .values()
        .filter(|proxy| {
            // Status filter
            if let Some(ref status) = status_filter {
                let proxy_status = format!("{:?}", proxy.status).to_lowercase();
                if status != "all" && proxy_status != status.to_lowercase() {
                    return false;
                }
            }

            // Type filter
            if let Some(ref ptype) = type_filter {
                let proxy_type = format!("{:?}", proxy.proxy_type).to_lowercase();
                if ptype != "all" && proxy_type != ptype.to_lowercase() {
                    return false;
                }
            }

            // Search filter
            if let Some(ref search_term) = search {
                if !search_term.is_empty() {
                    let addr = proxy.address().to_lowercase();
                    if !addr.contains(&search_term.to_lowercase()) {
                        return false;
                    }
                }
            }

            true
        })
        .cloned()
        .collect()
}
