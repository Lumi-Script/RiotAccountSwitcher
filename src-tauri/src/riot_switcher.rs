use std::collections::HashSet;
use std::fs;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};

use base64::engine::general_purpose::{STANDARD as BASE64_STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use chrono::{SecondsFormat, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::models::{
    AccountLogo, AccountProfile, ActionResult, AppSettings, AppStateSnapshot,
    DetectedRiotSession, KillProcessesResult, LaunchTarget, PartialAppSettings, ProcessError,
    SaveAccountPayload, ShortcutResult, SwitchResult, UpdateAccountPayload,
};
use crate::shortcut_service::{
    create_desktop_shortcut, generate_account_ico, load_custom_logo_data_url,
    remove_account_icon_assets, save_custom_logo_file,
};

const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const CORE_RIOT_EXES: &[&str] = &[
    "League of Legends.exe",
    "LeagueClient.exe",
    "LeagueClientUx.exe",
    "LeagueClientUxRender.exe",
    "LeagueCrashHandler64.exe",
    "LeagueCrashHandler.exe",
    "RiotClientServices.exe",
    "Riot Client.exe",
    "RiotClientUx.exe",
    "RiotClientUxRender.exe",
    "RiotClientCrashHandler.exe",
    "RiotClientElectron.exe",
];

const EXTRA_RIOT_EXES: &[&str] = &[
    "VALORANT.exe",
    "VALORANT-Win64-Shipping.exe",
    "LoR.exe",
];

const RIOT_REGISTRY_KEYS: &[&str] = &["HKCU\\Software\\Riot Games"];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredDatabase {
    #[serde(default = "default_db_version")]
    version: u32,
    #[serde(default)]
    active_account_id: Option<String>,
    #[serde(default)]
    accounts: Vec<AccountProfile>,
    #[serde(default)]
    settings: AppSettings,
}

fn default_db_version() -> u32 {
    1
}

#[derive(Debug, Clone)]
struct RunningProcessEntry {
    image_name: String,
    pid: u32,
}

fn copy_dir_recursive(src: &Path, dest: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dest)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let file_type = entry.file_type()?;
        let dest_path = dest.join(entry.file_name());
        if file_type.is_dir() {
            copy_dir_recursive(&entry.path(), &dest_path)?;
        } else {
            fs::copy(entry.path(), dest_path)?;
        }
    }
    Ok(())
}

fn copy_entry_if_exists(src: &Path, dest: &Path) -> Result<bool, String> {
    if !src.exists() {
        return Ok(false);
    }
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed creating dir: {e}"))?;
    }
    if src.is_dir() {
        copy_dir_recursive(src, dest).map_err(|e| format!("Failed copying dir: {e}"))?;
    } else {
        fs::copy(src, dest).map_err(|e| format!("Failed copying file: {e}"))?;
    }
    Ok(true)
}

fn remove_entry_if_exists(target: &Path) {
    if !target.exists() {
        return;
    }
    if target.is_dir() {
        let _ = fs::remove_dir_all(target);
    } else {
        let _ = fs::remove_file(target);
    }
}

fn normalize_win_path(raw: &str) -> PathBuf {
    PathBuf::from(raw.replace('/', "\\"))
}

fn decode_jwt_payload(token: &str) -> Option<serde_json::Value> {
    let mut parts = token.split('.');
    let _header = parts.next()?;
    let payload_b64 = parts.next()?.trim_end_matches('=');
    let bytes = URL_SAFE_NO_PAD.decode(payload_b64).ok()?;
    serde_json::from_slice::<serde_json::Value>(&bytes).ok()
}

pub struct RiotSwitcherEngine {
    data_dir: PathBuf,
    accounts_json_path: PathBuf,
    accounts_dir: PathBuf,
    icons_dir: PathBuf,
    backup_dir: PathBuf,
    riot_local_root: PathBuf,
    riot_data_dir: PathBuf,
    riot_config_dir: PathBuf,
    pending_add_flow: AtomicBool,
}

impl RiotSwitcherEngine {
    pub fn new(user_data_dir: PathBuf) -> Self {
        let local_app_data = std::env::var_os("LOCALAPPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(|| {
                let home = std::env::var_os("USERPROFILE")
                    .map(PathBuf::from)
                    .unwrap_or_else(|| PathBuf::from("C:\\Users\\Default"));
                home.join("AppData").join("Local")
            });

        let riot_local_root = local_app_data.join("Riot Games").join("Riot Client");
        let riot_data_dir = riot_local_root.join("Data");
        let riot_config_dir = riot_local_root.join("Config");

        Self {
            accounts_json_path: user_data_dir.join("accounts.json"),
            accounts_dir: user_data_dir.join("accounts"),
            icons_dir: user_data_dir.join("icons"),
            backup_dir: user_data_dir.join("pending-backup"),
            data_dir: user_data_dir,
            riot_local_root,
            riot_data_dir,
            riot_config_dir,
            pending_add_flow: AtomicBool::new(false),
        }
    }

    pub fn data_dir(&self) -> &Path {
        &self.data_dir
    }

    fn relative_session_targets(&self) -> Vec<PathBuf> {
        vec![
            PathBuf::from("Data").join("RiotGamesPrivateSettings.yaml"),
            PathBuf::from("Data").join("RiotClientPrivateSettings.yaml"),
            PathBuf::from("Data").join("Cookies"),
            PathBuf::from("Data").join("Sessions"),
            PathBuf::from("Config").join("RiotClientSettings.yaml"),
        ]
    }

    fn ensure_dirs(&self) -> Result<(), String> {
        fs::create_dir_all(&self.data_dir).map_err(|e| e.to_string())?;
        fs::create_dir_all(&self.accounts_dir).map_err(|e| e.to_string())?;
        fs::create_dir_all(&self.icons_dir).map_err(|e| e.to_string())?;
        Ok(())
    }

    fn load_db(&self) -> Result<StoredDatabase, String> {
        self.ensure_dirs()?;
        if !self.accounts_json_path.exists() {
            let detected_path = self.discover_riot_client_path();
            let initial = StoredDatabase {
                version: 1,
                active_account_id: None,
                accounts: Vec::new(),
                settings: AppSettings {
                    riot_client_path: detected_path,
                    ..AppSettings::default()
                },
            };
            self.save_db(&initial)?;
            return Ok(initial);
        }

        let raw = fs::read_to_string(&self.accounts_json_path)
            .map_err(|e| format!("Failed reading accounts.json: {e}"))?;
        let mut db: StoredDatabase = serde_json::from_str(&raw)
            .map_err(|e| format!("Failed parsing accounts.json: {e}"))?;

        if db.settings.riot_client_path.is_empty()
            || !Path::new(&db.settings.riot_client_path).exists()
        {
            let discovered = self.discover_riot_client_path();
            if !discovered.is_empty() {
                db.settings.riot_client_path = discovered;
            }
        }

        Ok(db)
    }

    fn save_db(&self, db: &StoredDatabase) -> Result<(), String> {
        self.ensure_dirs()?;
        let tmp_path = self.data_dir.join("accounts.json.tmp");
        let content = serde_json::to_string_pretty(db).map_err(|e| e.to_string())?;
        fs::write(&tmp_path, content).map_err(|e| e.to_string())?;
        fs::rename(&tmp_path, &self.accounts_json_path).map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn discover_riot_client_path(&self) -> String {
        let program_data = std::env::var_os("ProgramData")
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("C:\\ProgramData"));
        let installs_json_path = program_data
            .join("Riot Games")
            .join("RiotClientInstalls.json");

        if let Ok(raw) = fs::read_to_string(&installs_json_path) {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
                let mut candidates: Vec<String> = Vec::new();
                for key in ["rc_live", "rc_default"] {
                    if let Some(s) = val.get(key).and_then(|v| v.as_str()) {
                        candidates.push(s.to_string());
                    }
                }
                if let Some(map) = val.get("associated_client").and_then(|v| v.as_object()) {
                    for v in map.values() {
                        if let Some(s) = v.as_str() {
                            candidates.push(s.to_string());
                        }
                    }
                }
                for c in candidates {
                    let norm = normalize_win_path(&c);
                    if norm.exists() {
                        return norm.to_string_lossy().into_owned();
                    }
                }
            }
        }

        let default_exe = Path::new("C:\\Riot Games\\Riot Client\\RiotClientServices.exe");
        if default_exe.exists() {
            return default_exe.to_string_lossy().into_owned();
        }

        if let Ok(out) = Command::new("reg")
            .args([
                "query",
                "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Riot Game Riot_Client.live",
                "/v",
                "InstallLocation",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            if out.status.success() {
                let text = String::from_utf8_lossy(&out.stdout);
                for line in text.lines() {
                    if let Some(idx) = line.find("REG_SZ") {
                        let loc = line[idx + "REG_SZ".len()..].trim();
                        let exe = normalize_win_path(loc).join("RiotClientServices.exe");
                        if exe.exists() {
                            return exe.to_string_lossy().into_owned();
                        }
                    }
                }
            }
        }

        String::new()
    }

    fn list_running_target_entries(&self, include_extra: bool) -> Vec<RunningProcessEntry> {
        let mut targets: HashSet<String> =
            CORE_RIOT_EXES.iter().map(|s| s.to_lowercase()).collect();
        if include_extra {
            for s in EXTRA_RIOT_EXES {
                targets.insert(s.to_lowercase());
            }
        }

        let Ok(out) = Command::new("tasklist")
            .args(["/NH", "/FO", "CSV"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        else {
            return Vec::new();
        };

        let stdout = String::from_utf8_lossy(&out.stdout);
        let mut entries = Vec::new();
        for line in stdout.lines() {
            let trimmed = line.trim();
            if !trimmed.starts_with('"') {
                continue;
            }
            // Format: "Image Name","PID","Session Name","Session#","Mem Usage"
            let parts: Vec<&str> = trimmed.split("\",\"").collect();
            if parts.len() < 2 {
                continue;
            }
            let image_name = parts[0].trim_start_matches('"');
            let pid_str = parts[1].trim_end_matches('"');
            if let Ok(pid) = pid_str.parse::<u32>() {
                if targets.contains(&image_name.to_lowercase()) {
                    entries.push(RunningProcessEntry {
                        image_name: image_name.to_string(),
                        pid,
                    });
                }
            }
        }
        entries
    }

    pub fn list_running_target_processes(&self, include_extra: bool) -> Vec<String> {
        let entries = self.list_running_target_entries(include_extra);
        let mut seen = HashSet::new();
        let mut names = Vec::new();
        for e in entries {
            if seen.insert(e.image_name.to_lowercase()) {
                names.push(e.image_name);
            }
        }
        names
    }

    fn get_lockfile_paths(&self) -> Vec<PathBuf> {
        let mut candidates: Vec<PathBuf> = vec![
            self.riot_config_dir.join("lockfile"),
            PathBuf::from("C:\\Riot Games\\League of Legends\\lockfile"),
        ];

        let program_data = std::env::var_os("ProgramData")
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("C:\\ProgramData"));
        let installs_json_path = program_data
            .join("Riot Games")
            .join("RiotClientInstalls.json");

        if let Ok(raw) = fs::read_to_string(installs_json_path) {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
                if let Some(map) = val.get("associated_client").and_then(|v| v.as_object()) {
                    for client_dir in map.keys() {
                        let p = normalize_win_path(client_dir).join("lockfile");
                        if !candidates.contains(&p) {
                            candidates.push(p);
                        }
                    }
                }
            }
        }
        candidates
    }

    async fn post_process_control_quit(&self, lockfile_path: &Path) {
        let Ok(content) = fs::read_to_string(lockfile_path) else {
            return;
        };
        let parts: Vec<&str> = content.trim().split(':').collect();
        if parts.len() < 5 {
            return;
        }
        let Ok(port) = parts[2].parse::<u16>() else {
            return;
        };
        let password = parts[3];
        if port == 0 || password.is_empty() {
            return;
        }

        let auth = BASE64_STANDARD.encode(format!("riot:{password}"));
        let Ok(client) = reqwest::Client::builder()
            .danger_accept_invalid_certs(true)
            .timeout(Duration::from_millis(800))
            .build()
        else {
            return;
        };

        let url = format!("https://127.0.0.1:{port}/process-control/v1/process/quit");
        let _ = client
            .post(url)
            .header("Authorization", format!("Basic {auth}"))
            .header("Content-Length", "0")
            .send()
            .await;
    }

    async fn wait_for_target_exit(
        &self,
        include_extra: bool,
        timeout_ms: u64,
    ) -> Vec<RunningProcessEntry> {
        let deadline = Instant::now() + Duration::from_millis(timeout_ms);
        loop {
            let remaining = self.list_running_target_entries(include_extra);
            if remaining.is_empty() || Instant::now() >= deadline {
                return remaining;
            }
            tokio::time::sleep(Duration::from_millis(150)).await;
        }
    }

    fn send_graceful_wm_close(&self, entries: &[RunningProcessEntry]) {
        let mut unique_names = HashSet::new();
        for e in entries {
            unique_names.insert(e.image_name.clone());
        }

        for exe in unique_names {
            let _ = Command::new("taskkill")
                .args(["/IM", &exe])
                .creation_flags(CREATE_NO_WINDOW)
                .output();
        }

        if !entries.is_empty() {
            let pid_list = entries
                .iter()
                .map(|e| e.pid.to_string())
                .collect::<Vec<_>>()
                .join(",");
            let ps = format!(
                "Get-Process -Id {pid_list} -ErrorAction SilentlyContinue | Where-Object {{ $_.MainWindowHandle -ne 0 }} | ForEach-Object {{ $_.CloseMainWindow() | Out-Null }}"
            );
            let utf16: Vec<u8> = ps.encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
            let encoded = BASE64_STANDARD.encode(utf16);
            let _ = Command::new("powershell.exe")
                .args(["-NoProfile", "-NonInteractive", "-EncodedCommand", &encoded])
                .creation_flags(CREATE_NO_WINDOW)
                .output();
        }
    }

    fn try_elevated_taskkill(&self, exes: &[String]) {
        if exes.is_empty() {
            return;
        }
        let cmds = exes
            .iter()
            .map(|exe| format!("taskkill /F /IM \"{exe}\" /T"))
            .collect::<Vec<_>>()
            .join(" & ");
        let escaped_cmds = cmds.replace('\'', "''");
        let ps = format!(
            "Start-Process -FilePath 'cmd.exe' -ArgumentList '/c {escaped_cmds}' -Verb RunAs -Wait -WindowStyle Hidden"
        );
        let utf16: Vec<u8> = ps.encode_utf16().flat_map(|u| u.to_le_bytes()).collect();
        let encoded = BASE64_STANDARD.encode(utf16);
        let _ = Command::new("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-EncodedCommand", &encoded])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
    }

    pub async fn kill_riot_and_league_processes(
        &self,
        include_extra: bool,
    ) -> KillProcessesResult {
        let initial_entries = self.list_running_target_entries(include_extra);
        let mut initially_running = Vec::new();
        let mut seen = HashSet::new();
        for e in &initial_entries {
            if seen.insert(e.image_name.to_lowercase()) {
                initially_running.push(e.image_name.clone());
            }
        }

        if initially_running.is_empty() {
            return KillProcessesResult {
                ok: true,
                killed: Vec::new(),
                remaining: Vec::new(),
                errors: Vec::new(),
            };
        }

        // Stage 1: Graceful Riot Client & League Client shutdown via lockfiles
        let lockfiles = self.get_lockfile_paths();
        for lf in &lockfiles {
            self.post_process_control_quit(lf).await;
        }
        let mut remaining_entries = self.wait_for_target_exit(include_extra, 900).await;

        // Stage 2: Graceful WM_CLOSE (bypasses Vanguard PROCESS_TERMINATE restrictions)
        if !remaining_entries.is_empty() {
            self.send_graceful_wm_close(&remaining_entries);
            remaining_entries = self.wait_for_target_exit(include_extra, 800).await;
        }

        // Stage 3: Force terminate remaining targets by image name and PID
        let mut errors: Vec<ProcessError> = Vec::new();
        if !remaining_entries.is_empty() {
            let remaining_names: Vec<String> = {
                let mut set = HashSet::new();
                let mut out = Vec::new();
                for e in &remaining_entries {
                    if set.insert(e.image_name.to_lowercase()) {
                        out.push(e.image_name.clone());
                    }
                }
                out
            };

            for exe in &remaining_names {
                if let Ok(out) = Command::new("taskkill")
                    .args(["/F", "/IM", exe, "/T"])
                    .creation_flags(CREATE_NO_WINDOW)
                    .output()
                {
                    if !out.status.success() {
                        let msg = String::from_utf8_lossy(&out.stderr).trim().to_string();
                        if !msg.is_empty() && !msg.to_lowercase().contains("not found") {
                            errors.push(ProcessError {
                                process: exe.clone(),
                                reason: msg,
                            });
                        }
                    }
                }
            }

            remaining_entries = self.wait_for_target_exit(include_extra, 1200).await;
            if !remaining_entries.is_empty() {
                for entry in &remaining_entries {
                    if let Ok(out) = Command::new("taskkill")
                        .args(["/F", "/PID", &entry.pid.to_string(), "/T"])
                        .creation_flags(CREATE_NO_WINDOW)
                        .output()
                    {
                        if !out.status.success() {
                            let msg = String::from_utf8_lossy(&out.stderr).trim().to_string();
                            if !msg.is_empty() && !msg.to_lowercase().contains("not found") {
                                errors.push(ProcessError {
                                    process: entry.image_name.clone(),
                                    reason: msg,
                                });
                            }
                        }
                    }
                }
                remaining_entries = self.wait_for_target_exit(include_extra, 1500).await;
            }
        }

        // Stage 4: UAC-elevated fallback if access was denied
        if !remaining_entries.is_empty()
            && errors
                .iter()
                .any(|e| e.reason.to_lowercase().contains("access is denied"))
        {
            let mut set = HashSet::new();
            let mut stubborn = Vec::new();
            for e in &remaining_entries {
                if set.insert(e.image_name.to_lowercase()) {
                    stubborn.push(e.image_name.clone());
                }
            }
            self.try_elevated_taskkill(&stubborn);
            remaining_entries = self.wait_for_target_exit(include_extra, 1500).await;
        }

        let mut rem_set = HashSet::new();
        let mut remaining = Vec::new();
        for e in &remaining_entries {
            if rem_set.insert(e.image_name.to_lowercase()) {
                remaining.push(e.image_name.clone());
            }
        }

        let killed = initially_running
            .into_iter()
            .filter(|n| !rem_set.contains(&n.to_lowercase()))
            .collect();

        KillProcessesResult {
            ok: remaining.is_empty(),
            killed,
            remaining,
            errors,
        }
    }

    fn export_registry_snapshot(&self, dest_reg_file: &Path) -> bool {
        let reg_key = RIOT_REGISTRY_KEYS[0];
        let Ok(query) = Command::new("reg")
            .args(["query", reg_key])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        else {
            remove_entry_if_exists(dest_reg_file);
            return false;
        };

        if !query.status.success() {
            remove_entry_if_exists(dest_reg_file);
            return false;
        }

        if let Some(parent) = dest_reg_file.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let dest_str = dest_reg_file.to_string_lossy().into_owned();
        if let Ok(exp) = Command::new("reg")
            .args(["export", reg_key, &dest_str, "/y"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            return exp.status.success();
        }
        false
    }

    fn clear_riot_registry_keys(&self) {
        for reg_key in RIOT_REGISTRY_KEYS {
            let _ = Command::new("reg")
                .args(["delete", reg_key, "/f"])
                .creation_flags(CREATE_NO_WINDOW)
                .output();
        }
    }

    fn restore_registry_snapshot(&self, src_reg_file: &Path) -> bool {
        self.clear_riot_registry_keys();
        if !src_reg_file.exists() {
            return false;
        }
        let src_str = src_reg_file.to_string_lossy().into_owned();
        if let Ok(imp) = Command::new("reg")
            .args(["import", &src_str])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            return imp.status.success();
        }
        false
    }

    fn clear_live_riot_session_files(&self) {
        for rel in self.relative_session_targets() {
            remove_entry_if_exists(&self.riot_local_root.join(rel));
        }
        remove_entry_if_exists(&self.riot_config_dir.join("lockfile"));
    }

    fn snapshot_live_session_to_dir(&self, target_dir: &Path) -> Result<(), String> {
        remove_entry_if_exists(target_dir);
        let files_dir = target_dir.join("files");
        fs::create_dir_all(&files_dir).map_err(|e| e.to_string())?;

        for rel in self.relative_session_targets() {
            let _ = copy_entry_if_exists(
                &self.riot_local_root.join(&rel),
                &files_dir.join(&rel),
            )?;
        }

        self.export_registry_snapshot(&target_dir.join("registry.reg"));
        Ok(())
    }

    fn restore_session_from_dir(&self, source_dir: &Path) -> Result<bool, String> {
        self.clear_live_riot_session_files();
        let files_dir = source_dir.join("files");
        for rel in self.relative_session_targets() {
            let _ = copy_entry_if_exists(
                &files_dir.join(&rel),
                &self.riot_local_root.join(&rel),
            )?;
        }
        remove_entry_if_exists(&self.riot_config_dir.join("lockfile"));
        Ok(self.restore_registry_snapshot(&source_dir.join("registry.reg")))
    }

    pub fn detect_current_riot_session(&self) -> DetectedRiotSession {
        let candidates = [
            self.riot_data_dir.join("RiotGamesPrivateSettings.yaml"),
            self.riot_data_dir.join("RiotClientPrivateSettings.yaml"),
        ];

        let Some(active_yaml_path) = candidates.into_iter().find(|p| p.exists()) else {
            return DetectedRiotSession::default();
        };

        let Ok(raw_yaml) = fs::read_to_string(&active_yaml_path) else {
            return DetectedRiotSession::default();
        };

        let Ok(parsed) = serde_yaml::from_str::<serde_yaml::Value>(&raw_yaml) else {
            return DetectedRiotSession::default();
        };

        let riot_client_auth = parsed
            .get("psl")
            .and_then(|v| v.get("authorization"))
            .and_then(|v| v.get("riot-client"));

        let id_token = riot_client_auth
            .and_then(|v| v.get("id_token"))
            .and_then(|v| v.as_str());
        let refresh_token = riot_client_auth
            .and_then(|v| v.get("refresh_token"))
            .and_then(|v| v.as_str());

        if id_token.is_none() && refresh_token.is_none() {
            return DetectedRiotSession::default();
        }

        let payload = id_token.and_then(decode_jwt_payload);
        let puuid = payload
            .as_ref()
            .and_then(|p| p.get("sub"))
            .and_then(|v| v.as_str())
            .map(String::from);

        let acct = payload.as_ref().and_then(|p| p.get("acct"));
        let game_name = acct
            .and_then(|a| a.get("game_name"))
            .and_then(|v| v.as_str())
            .map(String::from);
        let tag_line = acct
            .and_then(|a| a.get("tag_line"))
            .and_then(|v| v.as_str())
            .map(String::from);

        let riot_id = match (&game_name, &tag_line) {
            (Some(g), Some(t)) => Some(format!("{g}#{t}")),
            (Some(g), None) => Some(g.clone()),
            _ => None,
        };

        let mut login_username: Option<String> = None;
        let mut region: Option<String> = None;

        if let Some(first_lol) = payload
            .as_ref()
            .and_then(|p| p.get("lol"))
            .and_then(|v| v.as_array())
            .and_then(|arr| arr.first())
        {
            if let Some(uname) = first_lol.get("uname").and_then(|v| v.as_str()) {
                login_username = Some(uname.to_string());
            }
            if let Some(cpid) = first_lol.get("cpid").and_then(|v| v.as_str()) {
                region = Some(cpid.to_string());
            }
        }

        if let Some(lol_regions) = payload
            .as_ref()
            .and_then(|p| p.get("lol_region"))
            .and_then(|v| v.as_array())
        {
            if let Some(active) = lol_regions
                .iter()
                .find(|r| r.get("active").and_then(|a| a.as_bool()) == Some(true))
            {
                if let Some(cpid) = active.get("cpid").and_then(|v| v.as_str()) {
                    region = Some(cpid.to_string());
                }
            }
        }

        if region.is_none() {
            let settings_yaml = self.riot_config_dir.join("RiotClientSettings.yaml");
            if let Ok(raw_cfg) = fs::read_to_string(settings_yaml) {
                if let Ok(cfg) = serde_yaml::from_str::<serde_yaml::Value>(&raw_cfg) {
                    let cfg_region = cfg
                        .get("install")
                        .and_then(|i| {
                            i.get("globals")
                                .and_then(|g| g.get("region"))
                                .or_else(|| i.get("localization").and_then(|l| l.get("region")))
                        })
                        .and_then(|v| v.as_str());
                    if let Some(r) = cfg_region {
                        region = Some(r.to_string());
                    }
                }
            }
        }

        DetectedRiotSession {
            has_session: true,
            puuid,
            riot_id,
            game_name,
            tag_line,
            login_username,
            region,
            source_file: Some(active_yaml_path.to_string_lossy().into_owned()),
        }
    }

    fn launch_riot_executable(
        &self,
        riot_client_path: &str,
        launch_target: LaunchTarget,
    ) -> Result<(), String> {
        if riot_client_path.is_empty() || !Path::new(riot_client_path).exists() {
            return Err(
                "RiotClientServices.exe was not found. Please set the Riot Client path in Settings."
                    .to_string(),
            );
        }

        let mut cmd = Command::new(riot_client_path);
        if launch_target == LaunchTarget::League {
            cmd.args(["--launch-product=league_of_legends", "--launch-patchline=live"]);
        }
        cmd.spawn()
            .map_err(|e| format!("Failed launching Riot Client: {e}"))?;
        Ok(())
    }

    pub fn get_state_snapshot(&self) -> Result<AppStateSnapshot, String> {
        let db = self.load_db()?;
        let accounts_with_icons: Vec<AccountProfile> = db
            .accounts
            .into_iter()
            .map(|mut acc| {
                if let AccountLogo::Custom {
                    ref file_name,
                    ref mut data_url,
                } = acc.logo
                {
                    *data_url = load_custom_logo_data_url(&self.icons_dir, file_name);
                }
                acc
            })
            .collect();

        let detected_session = self.detect_current_riot_session();
        let running = self.list_running_target_processes(db.settings.kill_valorant_and_lor);

        Ok(AppStateSnapshot {
            accounts: accounts_with_icons,
            active_account_id: db.active_account_id,
            settings: db.settings,
            detected_session,
            riot_running: !running.is_empty(),
            pending_add_flow: self.pending_add_flow.load(Ordering::Relaxed),
            data_dir: self.data_dir.to_string_lossy().into_owned(),
        })
    }

    pub fn update_settings(&self, partial: PartialAppSettings) -> Result<AppSettings, String> {
        let mut db = self.load_db()?;
        if let Some(v) = partial.riot_client_path {
            db.settings.riot_client_path = v;
        }
        if let Some(v) = partial.default_launch_target {
            db.settings.default_launch_target = v;
        }
        if let Some(v) = partial.close_app_on_switch {
            db.settings.close_app_on_switch = v;
        }
        if let Some(v) = partial.sync_outgoing_tokens {
            db.settings.sync_outgoing_tokens = v;
        }
        if let Some(v) = partial.kill_valorant_and_lor {
            db.settings.kill_valorant_and_lor = v;
        }
        if let Some(v) = partial.auto_check_updates {
            db.settings.auto_check_updates = v;
        }
        if let Some(v) = partial.rank_emblem_game {
            db.settings.rank_emblem_game = v;
        }
        self.save_db(&db)?;
        Ok(db.settings)
    }

    pub async fn start_add_new_account(&self) -> ActionResult {
        let db = match self.load_db() {
            Ok(d) => d,
            Err(e) => {
                return ActionResult {
                    ok: false,
                    message: e,
                    account: None,
                }
            }
        };

        if db.settings.riot_client_path.is_empty()
            || !Path::new(&db.settings.riot_client_path).exists()
        {
            return ActionResult {
                ok: false,
                message: "RiotClientServices.exe not found. Configure its path in Settings first."
                    .to_string(),
                account: None,
            };
        }

        let existing = self.detect_current_riot_session();
        if existing.has_session && !self.backup_dir.exists() {
            let _ = self.snapshot_live_session_to_dir(&self.backup_dir);
        }

        let kill_result = self
            .kill_riot_and_league_processes(db.settings.kill_valorant_and_lor)
            .await;
        if !kill_result.ok {
            return ActionResult {
                ok: false,
                message: format!(
                    "Could not close running process(es): {}. If a game match is active, close it first (Riot Vanguard protects League of Legends.exe).",
                    kill_result.remaining.join(", ")
                ),
                account: None,
            };
        }

        self.clear_live_riot_session_files();
        self.clear_riot_registry_keys();

        self.pending_add_flow.store(true, Ordering::Relaxed);
        if let Err(e) = self.launch_riot_executable(&db.settings.riot_client_path, LaunchTarget::Riot)
        {
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }

        ActionResult {
            ok: true,
            message: "Fresh Riot Client opened. Sign in (check \"Stay signed in\"), then click Save Account.".to_string(),
            account: None,
        }
    }

    pub async fn cancel_add_new_account(&self) -> ActionResult {
        if let Ok(db) = self.load_db() {
            let _ = self
                .kill_riot_and_league_processes(db.settings.kill_valorant_and_lor)
                .await;
        }
        if self.backup_dir.exists() {
            let _ = self.restore_session_from_dir(&self.backup_dir);
            remove_entry_if_exists(&self.backup_dir);
        }
        self.pending_add_flow.store(false, Ordering::Relaxed);
        ActionResult {
            ok: true,
            message: "Cancelled add account and restored previous session.".to_string(),
            account: None,
        }
    }

    pub fn save_current_session_as_account(
        &self,
        payload: SaveAccountPayload,
    ) -> ActionResult {
        let mut db = match self.load_db() {
            Ok(d) => d,
            Err(e) => {
                return ActionResult {
                    ok: false,
                    message: e,
                    account: None,
                }
            }
        };

        let detected = self.detect_current_riot_session();
        if !detected.has_session {
            return ActionResult {
                ok: false,
                message: "No active Riot login session detected yet. Sign into the Riot Client (check \"Stay signed in\") and try again.".to_string(),
                account: None,
            };
        }

        let id = Uuid::new_v4().to_string();
        let account_folder = self.accounts_dir.join(&id);
        if let Err(e) = self.snapshot_live_session_to_dir(&account_folder) {
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }

        let mut logo = payload.logo;
        if let AccountLogo::Custom { .. } = &logo {
            if let Some(src) = &payload.custom_image_source {
                match save_custom_logo_file(&self.icons_dir, &id, src) {
                    Ok((file_name, data_url)) => {
                        logo = AccountLogo::Custom {
                            file_name,
                            data_url: Some(data_url),
                        };
                    }
                    Err(e) => {
                        return ActionResult {
                            ok: false,
                            message: e,
                            account: None,
                        }
                    }
                }
            }
        }

        if let Err(e) = generate_account_ico(&self.icons_dir, &id, &logo) {
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }

        let trimmed_name = {
            let t = payload.display_name.trim();
            if !t.is_empty() {
                t.to_string()
            } else {
                detected
                    .riot_id
                    .clone()
                    .unwrap_or_else(|| "Riot Account".to_string())
            }
        };

        let now = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
        let stored_logo = match &logo {
            AccountLogo::Custom { file_name, .. } => AccountLogo::Custom {
                file_name: file_name.clone(),
                data_url: None,
            },
            AccountLogo::Rank { rank } => AccountLogo::Rank { rank: *rank },
        };

        let profile = AccountProfile {
            id: id.clone(),
            display_name: trimmed_name,
            riot_id: detected.riot_id,
            login_username: detected.login_username,
            region: detected.region,
            puuid: detected.puuid,
            notes: payload
                .notes
                .and_then(|n| {
                    let t = n.trim().to_string();
                    if t.is_empty() {
                        None
                    } else {
                        Some(t)
                    }
                }),
            logo: stored_logo,
            launch_target: payload.launch_target,
            created_at: now.clone(),
            last_used_at: Some(now),
            shortcut_path: None,
        };

        db.accounts.push(profile.clone());
        db.active_account_id = Some(id);
        if let Err(e) = self.save_db(&db) {
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }

        remove_entry_if_exists(&self.backup_dir);
        self.pending_add_flow.store(false, Ordering::Relaxed);

        let mut returned_profile = profile;
        returned_profile.logo = logo;

        ActionResult {
            ok: true,
            message: format!("Saved account \"{}\".", returned_profile.display_name),
            account: Some(returned_profile),
        }
    }

    pub fn update_account(
        &self,
        payload: UpdateAccountPayload,
        shortcut_target_exe: Option<&Path>,
        shortcut_working_dir: Option<&Path>,
    ) -> ActionResult {
        let mut db = match self.load_db() {
            Ok(d) => d,
            Err(e) => {
                return ActionResult {
                    ok: false,
                    message: e,
                    account: None,
                }
            }
        };

        let Some(idx) = db.accounts.iter().position(|a| a.id == payload.id) else {
            return ActionResult {
                ok: false,
                message: "Account not found.".to_string(),
                account: None,
            };
        };

        let existing = db.accounts[idx].clone();
        let mut next_logo = payload.logo;

        match (&next_logo, &payload.custom_image_source) {
            (AccountLogo::Custom { .. }, Some(src)) => {
                match save_custom_logo_file(&self.icons_dir, &existing.id, src) {
                    Ok((file_name, _)) => {
                        next_logo = AccountLogo::Custom {
                            file_name,
                            data_url: None,
                        };
                    }
                    Err(e) => {
                        return ActionResult {
                            ok: false,
                            message: e,
                            account: None,
                        }
                    }
                }
            }
            (AccountLogo::Rank { .. }, _) => {
                if let AccountLogo::Custom { file_name, .. } = &existing.logo {
                    let _ = fs::remove_file(self.icons_dir.join(file_name));
                }
            }
            _ => {
                if let AccountLogo::Custom { file_name, .. } = &next_logo {
                    next_logo = AccountLogo::Custom {
                        file_name: file_name.clone(),
                        data_url: None,
                    };
                }
            }
        }

        if let Err(e) = generate_account_ico(&self.icons_dir, &existing.id, &next_logo) {
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }

        let next_name = {
            let t = payload.display_name.trim();
            if t.is_empty() {
                existing.display_name.clone()
            } else {
                t.to_string()
            }
        };

        let mut updated = AccountProfile {
            id: existing.id,
            display_name: next_name,
            riot_id: existing.riot_id,
            login_username: existing.login_username,
            region: existing.region,
            puuid: existing.puuid,
            notes: payload.notes.and_then(|n| {
                let t = n.trim().to_string();
                if t.is_empty() {
                    None
                } else {
                    Some(t)
                }
            }),
            logo: next_logo,
            launch_target: payload.launch_target,
            created_at: existing.created_at,
            last_used_at: existing.last_used_at,
            shortcut_path: existing.shortcut_path,
        };

        let has_existing_shortcut = updated
            .shortcut_path
            .as_ref()
            .map_or(false, |p| Path::new(p).exists());
        if has_existing_shortcut {
            if let (Some(exe), Some(wd)) = (shortcut_target_exe, shortcut_working_dir) {
                let res = create_desktop_shortcut(&updated, &self.icons_dir, exe, wd);
                if res.ok {
                    updated.shortcut_path = res.shortcut_path;
                }
            }
        }

        db.accounts[idx] = updated.clone();
        if let Err(e) = self.save_db(&db) {
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }

        ActionResult {
            ok: true,
            message: format!("Updated \"{}\".", updated.display_name),
            account: Some(updated),
        }
    }

    pub fn delete_account(&self, account_id: &str) -> ActionResult {
        let mut db = match self.load_db() {
            Ok(d) => d,
            Err(e) => {
                return ActionResult {
                    ok: false,
                    message: e,
                    account: None,
                }
            }
        };

        let Some(idx) = db.accounts.iter().position(|a| a.id == account_id) else {
            return ActionResult {
                ok: false,
                message: "Account not found.".to_string(),
                account: None,
            };
        };

        let removed = db.accounts.remove(idx);
        if db.active_account_id.as_deref() == Some(account_id) {
            db.active_account_id = None;
        }
        if let Err(e) = self.save_db(&db) {
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }

        remove_entry_if_exists(&self.accounts_dir.join(account_id));
        remove_account_icon_assets(&self.icons_dir, &removed);

        ActionResult {
            ok: true,
            message: format!("Deleted \"{}\".", removed.display_name),
            account: None,
        }
    }

    pub fn refresh_account_tokens_from_live(&self, account_id: &str) -> ActionResult {
        let mut db = match self.load_db() {
            Ok(d) => d,
            Err(e) => {
                return ActionResult {
                    ok: false,
                    message: e,
                    account: None,
                }
            }
        };

        let Some(acc) = db.accounts.iter_mut().find(|a| a.id == account_id) else {
            return ActionResult {
                ok: false,
                message: "Account not found.".to_string(),
                account: None,
            };
        };

        let detected = self.detect_current_riot_session();
        if !detected.has_session {
            return ActionResult {
                ok: false,
                message: "No active Riot login session detected.".to_string(),
                account: None,
            };
        }

        if let Err(e) = self.snapshot_live_session_to_dir(&self.accounts_dir.join(account_id)) {
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }

        if detected.riot_id.is_some() {
            acc.riot_id = detected.riot_id;
        }
        if detected.region.is_some() {
            acc.region = detected.region;
        }
        if detected.puuid.is_some() {
            acc.puuid = detected.puuid;
        }
        if detected.login_username.is_some() {
            acc.login_username = detected.login_username;
        }
        let name = acc.display_name.clone();
        db.active_account_id = Some(account_id.to_string());

        if let Err(e) = self.save_db(&db) {
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }

        ActionResult {
            ok: true,
            message: format!("Synced active Riot session to \"{name}\"."),
            account: None,
        }
    }

    pub async fn switch_account(
        &self,
        account_id: &str,
        override_launch_target: Option<LaunchTarget>,
    ) -> SwitchResult {
        let mut db = match self.load_db() {
            Ok(d) => d,
            Err(e) => {
                return SwitchResult {
                    ok: false,
                    message: e,
                    account: None,
                    killed_processes: None,
                    remaining_processes: None,
                    registry_applied: None,
                }
            }
        };

        let Some(account_idx) = db.accounts.iter().position(|a| a.id == account_id) else {
            return SwitchResult {
                ok: false,
                message: format!("Account \"{account_id}\" was not found."),
                account: None,
                killed_processes: None,
                remaining_processes: None,
                registry_applied: None,
            };
        };

        let account_folder = self.accounts_dir.join(&db.accounts[account_idx].id);
        if !account_folder.join("files").exists() {
            return SwitchResult {
                ok: false,
                message: format!(
                    "Saved session files for \"{}\" are missing.",
                    db.accounts[account_idx].display_name
                ),
                account: None,
                killed_processes: None,
                remaining_processes: None,
                registry_applied: None,
            };
        }

        let kill_result = self
            .kill_riot_and_league_processes(db.settings.kill_valorant_and_lor)
            .await;
        if !kill_result.ok {
            return SwitchResult {
                ok: false,
                message: format!(
                    "Could not close {}. If a League match is active, exit the game first (Riot Vanguard blocks force-closing League of Legends.exe).",
                    kill_result.remaining.join(", ")
                ),
                account: None,
                killed_processes: Some(kill_result.killed),
                remaining_processes: Some(kill_result.remaining),
                registry_applied: None,
            };
        }

        if db.settings.sync_outgoing_tokens {
            let current = self.detect_current_riot_session();
            if current.has_session {
                if let Some(puuid) = current.puuid.as_deref() {
                    if let Some(outgoing) = db
                        .accounts
                        .iter()
                        .find(|a| a.puuid.as_deref() == Some(puuid) && a.id != account_id)
                    {
                        let _ = self.snapshot_live_session_to_dir(&self.accounts_dir.join(&outgoing.id));
                    }
                }
            }
        }

        let registry_applied = match self.restore_session_from_dir(&account_folder) {
            Ok(r) => r,
            Err(e) => {
                return SwitchResult {
                    ok: false,
                    message: e,
                    account: None,
                    killed_processes: Some(kill_result.killed),
                    remaining_processes: Some(kill_result.remaining),
                    registry_applied: None,
                }
            }
        };

        let now = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
        db.accounts[account_idx].last_used_at = Some(now);
        let updated_account = db.accounts[account_idx].clone();
        db.active_account_id = Some(updated_account.id.clone());
        if let Err(e) = self.save_db(&db) {
            return SwitchResult {
                ok: false,
                message: e,
                account: None,
                killed_processes: Some(kill_result.killed),
                remaining_processes: Some(kill_result.remaining),
                registry_applied: Some(registry_applied),
            };
        }

        self.pending_add_flow.store(false, Ordering::Relaxed);
        remove_entry_if_exists(&self.backup_dir);

        let launch_target = override_launch_target.unwrap_or(updated_account.launch_target);
        if let Err(e) = self.launch_riot_executable(&db.settings.riot_client_path, launch_target)
        {
            return SwitchResult {
                ok: false,
                message: e,
                account: Some(updated_account),
                killed_processes: Some(kill_result.killed),
                remaining_processes: Some(kill_result.remaining),
                registry_applied: Some(registry_applied),
            };
        }

        let target_label = if launch_target == LaunchTarget::League {
            "League of Legends"
        } else {
            "Riot Client"
        };

        SwitchResult {
            ok: true,
            message: format!(
                "Switched to \"{}\" and launched {target_label}.",
                updated_account.display_name
            ),
            account: Some(updated_account),
            killed_processes: Some(kill_result.killed),
            remaining_processes: Some(kill_result.remaining),
            registry_applied: Some(registry_applied),
        }
    }

    pub fn create_account_desktop_shortcut(
        &self,
        account_id: &str,
        target_exe: &Path,
        working_dir: &Path,
    ) -> ShortcutResult {
        let mut db = match self.load_db() {
            Ok(d) => d,
            Err(e) => {
                return ShortcutResult {
                    ok: false,
                    message: e,
                    shortcut_path: None,
                    ico_path: None,
                }
            }
        };

        let Some(idx) = db.accounts.iter().position(|a| a.id == account_id) else {
            return ShortcutResult {
                ok: false,
                message: "Account not found.".to_string(),
                shortcut_path: None,
                ico_path: None,
            };
        };

        let result = create_desktop_shortcut(
            &db.accounts[idx],
            &self.icons_dir,
            target_exe,
            working_dir,
        );
        if result.ok {
            if let Some(ref sc_path) = result.shortcut_path {
                db.accounts[idx].shortcut_path = Some(sc_path.clone());
                let _ = self.save_db(&db);
            }
        }
        result
    }
}
