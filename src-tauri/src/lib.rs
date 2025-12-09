mod commands;
mod proxy;

use commands::proxy::AppState;
use std::sync::Arc;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(Arc::new(AppState::default()))
        .invoke_handler(tauri::generate_handler![
            // Import commands
            commands::import_proxies_from_text,
            commands::import_proxies_from_csv,
            commands::import_proxies_from_json,
            commands::export_proxies_to_string,
            // Proxy commands
            commands::add_proxies,
            commands::get_proxies,
            commands::get_proxy_stats,
            commands::clear_proxies,
            commands::delete_proxies,
            commands::update_proxy_status,
            commands::start_testing,
            commands::stop_testing,
            commands::is_testing,
            commands::get_filtered_proxies,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
