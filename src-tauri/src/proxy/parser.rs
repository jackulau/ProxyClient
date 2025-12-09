use super::types::{Proxy, ProxyType};
use std::collections::HashSet;
use std::net::IpAddr;

/// Maximum allowed hostname length (per RFC 1035)
const MAX_HOSTNAME_LENGTH: usize = 253;

/// Validates a hostname or IP address for security
fn is_valid_host(host: &str) -> bool {
    // Check for empty or excessively long hostnames
    if host.is_empty() || host.len() > MAX_HOSTNAME_LENGTH {
        return false;
    }

    // Check for dangerous characters (null bytes, whitespace, newlines)
    if host.contains(|c: char| c.is_whitespace() || c == '\0' || c == '\n' || c == '\r') {
        return false;
    }

    // Check for shell/command injection characters
    if host.contains(|c: char| matches!(c, ';' | '|' | '&' | '$' | '`' | '>' | '<' | '\\' | '"' | '\'')) {
        return false;
    }

    // Try to parse as IP address first
    if host.parse::<IpAddr>().is_ok() {
        return true;
    }

    // Validate hostname format (alphanumeric, hyphens, dots)
    let valid_hostname = host.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '.');

    // Hostname must not start or end with hyphen or dot
    if host.starts_with('-') || host.ends_with('-') || host.starts_with('.') || host.ends_with('.') {
        return false;
    }

    // Check for consecutive dots
    if host.contains("..") {
        return false;
    }

    valid_hostname
}

/// Validates a port number
fn is_valid_port(port: u16) -> bool {
    port > 0
}

pub fn parse_proxies(content: &str, default_type: ProxyType) -> Vec<Proxy> {
    let mut proxies = Vec::new();
    let mut seen = HashSet::new();

    for line in content.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') || line.starts_with("//") {
            continue;
        }

        if let Some(proxy) = parse_line(line, default_type.clone()) {
            let key = format!("{}:{}", proxy.host, proxy.port);
            if !seen.contains(&key) {
                seen.insert(key);
                proxies.push(proxy);
            }
        }
    }

    proxies
}

fn parse_line(line: &str, default_type: ProxyType) -> Option<Proxy> {
    // Try different formats:
    // 1. ip:port
    // 2. ip:port:username:password
    // 3. type://ip:port
    // 4. type://username:password@ip:port

    let line = line.trim();

    // Check for URL format with scheme
    if line.contains("://") {
        return parse_url_format(line);
    }

    // Split by colon
    let parts: Vec<&str> = line.split(':').collect();

    match parts.len() {
        2 => {
            // ip:port
            let host = parts[0].trim().to_string();
            if !is_valid_host(&host) {
                return None;
            }
            let port: u16 = parts[1].trim().parse().ok()?;
            if !is_valid_port(port) {
                return None;
            }
            Some(Proxy::new(host, port, default_type))
        }
        4 => {
            // ip:port:username:password
            let host = parts[0].trim().to_string();
            if !is_valid_host(&host) {
                return None;
            }
            let port: u16 = parts[1].trim().parse().ok()?;
            if !is_valid_port(port) {
                return None;
            }
            let username = parts[2].trim().to_string();
            let password = parts[3].trim().to_string();
            Some(Proxy::new(host, port, default_type).with_auth(username, password))
        }
        _ => None,
    }
}

fn parse_url_format(url: &str) -> Option<Proxy> {
    // Parse formats like:
    // http://ip:port
    // socks5://user:pass@ip:port

    let (scheme, rest) = url.split_once("://")?;
    let proxy_type = match scheme.to_lowercase().as_str() {
        "http" => ProxyType::Http,
        "https" => ProxyType::Https,
        "socks4" => ProxyType::Socks4,
        "socks5" => ProxyType::Socks5,
        _ => return None,
    };

    // Check for auth
    if rest.contains('@') {
        let (auth, host_port) = rest.rsplit_once('@')?;
        let (username, password) = auth.split_once(':')?;
        let (host, port_str) = host_port.rsplit_once(':')?;
        let port: u16 = port_str.parse().ok()?;

        if !is_valid_host(host) || !is_valid_port(port) {
            return None;
        }

        Some(Proxy::new(host.to_string(), port, proxy_type)
            .with_auth(username.to_string(), password.to_string()))
    } else {
        let (host, port_str) = rest.rsplit_once(':')?;
        let port: u16 = port_str.parse().ok()?;

        if !is_valid_host(host) || !is_valid_port(port) {
            return None;
        }

        Some(Proxy::new(host.to_string(), port, proxy_type))
    }
}

pub fn parse_csv(content: &str) -> Vec<Proxy> {
    let mut proxies = Vec::new();
    let mut seen = HashSet::new();
    let mut lines = content.lines();

    // Skip header if present
    let first_line = lines.next();
    if let Some(header) = first_line {
        let header_lower = header.to_lowercase();
        // If it doesn't look like a header, try to parse it
        if !header_lower.contains("host") && !header_lower.contains("ip") && !header_lower.contains("proxy") {
            if let Some(proxy) = parse_csv_line(header) {
                let key = format!("{}:{}", proxy.host, proxy.port);
                if !seen.contains(&key) {
                    seen.insert(key);
                    proxies.push(proxy);
                }
            }
        }
    }

    for line in lines {
        if let Some(proxy) = parse_csv_line(line) {
            let key = format!("{}:{}", proxy.host, proxy.port);
            if !seen.contains(&key) {
                seen.insert(key);
                proxies.push(proxy);
            }
        }
    }

    proxies
}

fn parse_csv_line(line: &str) -> Option<Proxy> {
    let parts: Vec<&str> = line.split(',').collect();
    if parts.len() < 2 {
        return None;
    }

    let host = parts[0].trim().trim_matches('"').to_string();
    if !is_valid_host(&host) {
        return None;
    }

    let port: u16 = parts[1].trim().trim_matches('"').parse().ok()?;
    if !is_valid_port(port) {
        return None;
    }

    let proxy_type = if parts.len() > 2 {
        match parts[2].trim().trim_matches('"').to_lowercase().as_str() {
            "https" => ProxyType::Https,
            "socks4" => ProxyType::Socks4,
            "socks5" => ProxyType::Socks5,
            _ => ProxyType::Http,
        }
    } else {
        ProxyType::Http
    };

    let mut proxy = Proxy::new(host, port, proxy_type);

    if parts.len() > 4 {
        let username = parts[3].trim().trim_matches('"').to_string();
        let password = parts[4].trim().trim_matches('"').to_string();
        if !username.is_empty() && !password.is_empty() {
            proxy = proxy.with_auth(username, password);
        }
    }

    Some(proxy)
}

pub fn parse_json(content: &str) -> Result<Vec<Proxy>, serde_json::Error> {
    // Try to parse as array of proxy objects
    if let Ok(proxies) = serde_json::from_str::<Vec<Proxy>>(content) {
        // Filter out invalid proxies
        let valid_proxies: Vec<Proxy> = proxies
            .into_iter()
            .filter(|p| is_valid_host(&p.host) && is_valid_port(p.port))
            .collect();
        return Ok(valid_proxies);
    }

    // Try to parse as array of strings (ip:port format)
    if let Ok(strings) = serde_json::from_str::<Vec<String>>(content) {
        let proxies = strings
            .iter()
            .filter_map(|s| parse_line(s, ProxyType::Http))
            .collect();
        return Ok(proxies);
    }

    // Return empty if we can't parse
    Ok(Vec::new())
}

pub fn export_proxies(proxies: &[Proxy], format: &str, include_auth: bool) -> String {
    match format {
        "txt" => proxies
            .iter()
            .map(|p| {
                if include_auth && p.username.is_some() && p.password.is_some() {
                    format!(
                        "{}:{}:{}:{}",
                        p.host,
                        p.port,
                        p.username.as_ref().unwrap(),
                        p.password.as_ref().unwrap()
                    )
                } else {
                    format!("{}:{}", p.host, p.port)
                }
            })
            .collect::<Vec<_>>()
            .join("\n"),

        "csv" => {
            let header = "host,port,type,username,password";
            let rows: Vec<String> = proxies
                .iter()
                .map(|p| {
                    format!(
                        "{},{},{},{},{}",
                        p.host,
                        p.port,
                        p.proxy_type,
                        p.username.as_deref().unwrap_or(""),
                        p.password.as_deref().unwrap_or("")
                    )
                })
                .collect();
            format!("{}\n{}", header, rows.join("\n"))
        }

        "json" => serde_json::to_string_pretty(proxies).unwrap_or_default(),

        _ => String::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_simple() {
        let content = "192.168.1.1:8080\n10.0.0.1:3128";
        let proxies = parse_proxies(content, ProxyType::Http);
        assert_eq!(proxies.len(), 2);
        assert_eq!(proxies[0].host, "192.168.1.1");
        assert_eq!(proxies[0].port, 8080);
    }

    #[test]
    fn test_parse_with_auth() {
        let content = "192.168.1.1:8080:user:pass";
        let proxies = parse_proxies(content, ProxyType::Http);
        assert_eq!(proxies.len(), 1);
        assert_eq!(proxies[0].username, Some("user".to_string()));
    }

    #[test]
    fn test_parse_url_format() {
        let content = "socks5://192.168.1.1:1080";
        let proxies = parse_proxies(content, ProxyType::Http);
        assert_eq!(proxies.len(), 1);
        assert_eq!(proxies[0].proxy_type, ProxyType::Socks5);
    }

    #[test]
    fn test_deduplication() {
        let content = "192.168.1.1:8080\n192.168.1.1:8080\n192.168.1.1:8080";
        let proxies = parse_proxies(content, ProxyType::Http);
        assert_eq!(proxies.len(), 1);
    }

    #[test]
    fn test_invalid_port_zero() {
        let content = "192.168.1.1:0";
        let proxies = parse_proxies(content, ProxyType::Http);
        assert_eq!(proxies.len(), 0);
    }

    #[test]
    fn test_invalid_host_injection() {
        // Test for command injection attempts
        let content = "192.168.1.1;rm -rf /:8080";
        let proxies = parse_proxies(content, ProxyType::Http);
        assert_eq!(proxies.len(), 0);
    }

    #[test]
    fn test_invalid_host_whitespace() {
        let content = "192.168.1.1 malicious:8080";
        let proxies = parse_proxies(content, ProxyType::Http);
        assert_eq!(proxies.len(), 0);
    }

    #[test]
    fn test_valid_hostname() {
        let content = "proxy.example.com:8080";
        let proxies = parse_proxies(content, ProxyType::Http);
        assert_eq!(proxies.len(), 1);
        assert_eq!(proxies[0].host, "proxy.example.com");
    }

    #[test]
    fn test_host_validation_function() {
        assert!(is_valid_host("192.168.1.1"));
        assert!(is_valid_host("proxy.example.com"));
        assert!(is_valid_host("my-proxy.test.org"));
        assert!(!is_valid_host(""));
        assert!(!is_valid_host("host;injection"));
        assert!(!is_valid_host("host|pipe"));
        assert!(!is_valid_host("host with spaces"));
        assert!(!is_valid_host("-invalid"));
        assert!(!is_valid_host("invalid-"));
        assert!(!is_valid_host(".invalid"));
        assert!(!is_valid_host("invalid."));
        assert!(!is_valid_host("double..dot"));
    }
}
