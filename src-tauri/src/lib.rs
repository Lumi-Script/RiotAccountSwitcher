mod models;
mod ranks;
mod riot_switcher;
mod shortcut_service;
mod updater_service;

use std::os::windows::process::CommandExt;
use std::path::PathBuf;
use std::process::Command;
use std::sync::Arc;
use std::time::Duration;

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::{DialogExt, FilePath};

use crate::models::{
    ActionResult, AppSettings, AppStateSnapshot, KillProcessesResult, LaunchTarget,
    PartialAppSettings, PickedLogoImage, SaveAccountPayload, ShortcutResult, SwitchResult,
    UpdateAccountPayload, UpdateInfo,
};
use crate::riot_switcher::RiotSwitcherEngine;
use crate::updater_service::{check_for_updates, download_and_install_update};

const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct AppState {
    engine: Arc<RiotSwitcherEngine>,
}

fn resolve_user_data_dir() -> PathBuf {
    let app_data = std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| {
            let home = std::env::var_os("USERPROFILE")
                .map(PathBuf::from)
                .unwrap_or_else(|| PathBuf::from("C:\\Users\\Default"));
            home.join("AppData").join("Roaming")
        });
    app_data.join("RiotAccSwitcher")
}

fn current_exe_and_dir() -> (PathBuf, PathBuf) {
    let exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("Riot Account Switcher.exe"));
    let dir = exe
        .parent()
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."));
    (exe, dir)
}

fn get_arg_value(args: &[String], flag: &str) -> Option<String> {
    if let Some(pos) = args.iter().position(|a| a == flag) {
        if let Some(val) = args.get(pos + 1) {
            return Some(val.clone());
        }
    }
    let prefix = format!("{flag}=");
    args.iter()
        .find_map(|a| a.strip_prefix(&prefix).map(String::from))
}

fn show_native_error_box(title: &str, message: &str) {
    let ps_escape = |v: &str| format!("'{}'", v.replace('\'', "''"));
    let ps = format!(
        "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show({}, {}, 'OK', 'Error') | Out-Null",
        ps_escape(message),
        ps_escape(title),
    );
    let utf16: Vec<u8> = ps.encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
    let encoded = BASE64_STANDARD.encode(utf16);
    let _ = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-EncodedCommand", &encoded])
        .creation_flags(CREATE_NO_WINDOW)
        .output();
}

#[tauri::command]
fn get_state(state: State<'_, AppState>) -> Result<AppStateSnapshot, String> {
    state.engine.get_state_snapshot()
}

#[tauri::command]
fn update_settings(
    state: State<'_, AppState>,
    partial: PartialAppSettings,
) -> Result<AppSettings, String> {
    state.engine.update_settings(partial)
}

#[tauri::command]
fn browse_riot_exe(app: AppHandle) -> Option<String> {
    let picked: Option<FilePath> = app
        .dialog()
        .file()
        .set_title("Select RiotClientServices.exe")
        .add_filter("Executable", &["exe"])
        .blocking_pick_file();
    picked.and_then(|fp| fp.into_path().ok().map(|p| p.to_string_lossy().into_owned()))
}

#[tauri::command]
fn browse_logo_image(app: AppHandle) -> Option<PickedLogoImage> {
    let picked: Option<FilePath> = app
        .dialog()
        .file()
        .set_title("Select Account Logo Image")
        .add_filter("Images", &["png", "jpg", "jpeg", "webp", "svg", "ico"])
        .blocking_pick_file();
    let path = picked?.into_path().ok()?;
    let bytes = std::fs::read(&path).ok()?;
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("png")
        .to_lowercase();
    let mime = match ext.as_str() {
        "svg" => "image/svg+xml",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "ico" => "image/x-icon",
        _ => "image/png",
    };
    Some(PickedLogoImage {
        path: path.to_string_lossy().into_owned(),
        data_url: format!("data:{mime};base64,{}", BASE64_STANDARD.encode(bytes)),
    })
}

#[tauri::command]
fn open_data_folder(state: State<'_, AppState>) -> Result<(), String> {
    let dir = state.engine.data_dir();
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    Command::new("explorer.exe")
        .arg(dir)
        .spawn()
        .map_err(|e| format!("Failed to open data folder: {e}"))?;
    Ok(())
}

#[tauri::command]
async fn kill_riot_processes(state: State<'_, AppState>) -> Result<KillProcessesResult, String> {
    let snap = state.engine.get_state_snapshot()?;
    Ok(state
        .engine
        .kill_riot_and_league_processes(snap.settings.kill_valorant_and_lor)
        .await)
}

#[tauri::command]
async fn start_add_new_account(state: State<'_, AppState>) -> Result<ActionResult, String> {
    Ok(state.engine.start_add_new_account().await)
}

#[tauri::command]
async fn cancel_add_new_account(state: State<'_, AppState>) -> Result<ActionResult, String> {
    Ok(state.engine.cancel_add_new_account().await)
}

#[tauri::command]
fn save_current_session(
    state: State<'_, AppState>,
    payload: SaveAccountPayload,
) -> ActionResult {
    state.engine.save_current_session_as_account(payload)
}

#[tauri::command]
fn update_account(state: State<'_, AppState>, payload: UpdateAccountPayload) -> ActionResult {
    let (exe, dir) = current_exe_and_dir();
    state
        .engine
        .update_account(payload, Some(&exe), Some(&dir))
}

#[tauri::command]
fn delete_account(state: State<'_, AppState>, account_id: String) -> ActionResult {
    state.engine.delete_account(&account_id)
}

#[tauri::command]
async fn switch_account(
    app: AppHandle,
    state: State<'_, AppState>,
    account_id: String,
    override_launch_target: Option<LaunchTarget>,
) -> Result<SwitchResult, String> {
    let result = state
        .engine
        .switch_account(&account_id, override_launch_target)
        .await;
    if result.ok {
        if let Ok(snap) = state.engine.get_state_snapshot() {
            if snap.settings.close_app_on_switch {
                let app_clone = app.clone();
                tauri::async_runtime::spawn(async move {
                    tokio::time::sleep(Duration::from_millis(400)).await;
                    app_clone.exit(0);
                });
            }
        }
    }
    Ok(result)
}

#[tauri::command]
fn refresh_account_from_live(state: State<'_, AppState>, account_id: String) -> ActionResult {
    state.engine.refresh_account_tokens_from_live(&account_id)
}

#[tauri::command]
fn create_desktop_shortcut(state: State<'_, AppState>, account_id: String) -> ShortcutResult {
    let (exe, dir) = current_exe_and_dir();
    state
        .engine
        .create_account_desktop_shortcut(&account_id, &exe, &dir)
}

#[tauri::command]
fn get_app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
async fn check_updates(app: AppHandle) -> UpdateInfo {
    let version = app.package_info().version.to_string();
    check_for_updates(&version).await
}

#[tauri::command]
async fn install_update(
    app: AppHandle,
    installer_url: String,
    installer_name: Option<String>,
) -> ActionResult {
    download_and_install_update(&app, installer_url, installer_name).await
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Only HTTPS URLs are allowed.".to_string());
    }
    Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", &url])
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| format!("Failed opening URL: {e}"))?;
    Ok(())
}

pub fn run() {
    let args: Vec<String> = std::env::args().collect();
    let user_data_dir = resolve_user_data_dir();
    let engine = Arc::new(RiotSwitcherEngine::new(user_data_dir));

    // Headless CLI switch mode for desktop shortcuts (never opens GUI or checks updates)
    if let Some(account_id) = get_arg_value(&args, "--switch") {
        let launch_override = get_arg_value(&args, "--launch").and_then(|v| match v.as_str() {
            "riot" => Some(LaunchTarget::Riot),
            "league" => Some(LaunchTarget::League),
            _ => None,
        });

        let rt = tokio::runtime::Runtime::new().expect("failed to start runtime");
        let res = rt.block_on(engine.switch_account(&account_id, launch_override));
        if !res.ok {
            show_native_error_box("Riot Account Switcher", &res.message);
            std::process::exit(1);
        }
        std::process::exit(0);
    }

    let engine_for_setup = Arc::clone(&engine);

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState { engine })
        .invoke_handler(tauri::generate_handler![
            get_state,
            update_settings,
            browse_riot_exe,
            browse_logo_image,
            open_data_folder,
            kill_riot_processes,
            start_add_new_account,
            cancel_add_new_account,
            save_current_session,
            update_account,
            delete_account,
            switch_account,
            refresh_account_from_live,
            create_desktop_shortcut,
            get_app_version,
            check_updates,
            install_update,
            open_external_url,
        ])
        .setup(move |app| {
            let app_handle = app.handle().clone();
            let engine_clone = Arc::clone(&engine_for_setup);
            let version = app_handle.package_info().version.to_string();

            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_millis(650)).await;
                if let Ok(snap) = engine_clone.get_state_snapshot() {
                    if !snap.settings.auto_check_updates {
                        return;
                    }
                    let info = check_for_updates(&version).await;
                    if info.update_available && info.error.is_none() {
                        let _ = app_handle.emit("updater:available", &info);
                    }
                }
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
