use crate::proxy::{parse_csv, parse_json, parse_proxies, export_proxies, Proxy, ProxyType};
use tauri::command;

#[command]
pub fn import_proxies_from_text(
    content: String,
    proxy_type: String,
) -> Result<Vec<Proxy>, String> {
    let ptype = match proxy_type.to_lowercase().as_str() {
        "https" => ProxyType::Https,
        "socks4" => ProxyType::Socks4,
        "socks5" => ProxyType::Socks5,
        _ => ProxyType::Http,
    };

    Ok(parse_proxies(&content, ptype))
}

#[command]
pub fn import_proxies_from_csv(content: String) -> Result<Vec<Proxy>, String> {
    Ok(parse_csv(&content))
}

#[command]
pub fn import_proxies_from_json(content: String) -> Result<Vec<Proxy>, String> {
    parse_json(&content).map_err(|e| format!("Failed to parse JSON: {}", e))
}

#[command]
pub fn export_proxies_to_string(
    proxies: Vec<Proxy>,
    format: String,
    include_auth: bool,
) -> Result<String, String> {
    Ok(export_proxies(&proxies, &format, include_auth))
}
