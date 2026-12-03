use std::fs::File;
use std::io::{Read, Write};
use std::path::PathBuf;
use std::process::Command;
use std::time::Duration;

use semver::Version;
use serde::Deserialize;
use tauri::{AppHandle, Emitter};

use crate::models::{ActionResult, UpdateDownloadProgress, UpdateInfo};

const GITHUB_OWNER: &str = "Lumi-Script";
const GITHUB_REPO: &str = "RiotAccountSwitcher";

#[derive(Debug, Deserialize)]
struct GitHubReleaseAsset {
    name: String,
    size: u64,
    browser_download_url: String,
}

#[derive(Debug, Deserialize)]
struct GitHubReleaseResponse {
    tag_name: String,
    name: Option<String>,
    body: Option<String>,
    published_at: Option<String>,
    html_url: String,
    assets: Option<Vec<GitHubReleaseAsset>>,
}

#[derive(Debug, Deserialize)]
struct GitHubRefObject {
    #[serde(rename = "type")]
    obj_type: String,
    url: String,
}

#[derive(Debug, Deserialize)]
struct GitHubRefResponse {
    object: Option<GitHubRefObject>,
}

#[derive(Debug, Deserialize)]
struct GitHubTagObjectResponse {
    message: Option<String>,
}

fn normalize_version(raw: &str) -> String {
    raw.trim().trim_start_matches(['v', 'V']).to_string()
}

fn parse_semver_lenient(raw: &str) -> Option<Version> {
    let clean = normalize_version(raw);
    if let Ok(v) = Version::parse(&clean) {
        return Some(v);
    }
    let parts: Vec<&str> = clean.split('.').collect();
    if parts.len() == 2 {
        Version::parse(&format!("{clean}.0")).ok()
    } else {
        None
    }
}

pub fn is_newer_version(latest: &str, current: &str) -> bool {
    match (parse_semver_lenient(latest), parse_semver_lenient(current)) {
        (Some(l), Some(c)) => l > c,
        _ => normalize_version(latest) != normalize_version(current),
    }
}

fn strip_pgp_signature(message: &str) -> String {
    match message.find("-----BEGIN PGP SIGNATURE-----") {
        Some(idx) => message[..idx].trim().to_string(),
        None => message.trim().to_string(),
    }
}

fn build_github_client(current_version: &str, timeout_secs: u64) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .user_agent(format!("RiotAccountSwitcher/{current_version}"))
        .build()
        .map_err(|e| format!("Failed to create HTTP client: {e}"))
}

async fn fetch_annotated_tag_notes(
    client: &reqwest::Client,
    tag_name: &str,
) -> Option<String> {
    let ref_url = format!(
        "https://api.github.com/repos/{GITHUB_OWNER}/{GITHUB_REPO}/git/ref/tags/{tag_name}"
    );
    let ref_resp = client
        .get(&ref_url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .ok()?;
    if !ref_resp.status().is_success() {
        return None;
    }
    let ref_data: GitHubRefResponse = ref_resp.json().await.ok()?;
    let obj = ref_data.object?;
    if obj.obj_type != "tag" || obj.url.is_empty() {
        return None;
    }

    let tag_resp = client
        .get(&obj.url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .ok()?;
    if !tag_resp.status().is_success() {
        return None;
    }
    let tag_data: GitHubTagObjectResponse = tag_resp.json().await.ok()?;
    let msg = tag_data.message?;
    let stripped = strip_pgp_signature(&msg);
    if stripped.is_empty() {
        None
    } else {
        Some(stripped)
    }
}

pub async fn check_for_updates(app_version: &str) -> UpdateInfo {
    let current_version = normalize_version(app_version);
    let release_api_url =
        format!("https://api.github.com/repos/{GITHUB_OWNER}/{GITHUB_REPO}/releases/latest");
    let fallback_release_url =
        format!("https://github.com/{GITHUB_OWNER}/{GITHUB_REPO}/releases");

    let client = match build_github_client(&current_version, 8) {
        Ok(c) => c,
        Err(e) => {
            return UpdateInfo {
                update_available: false,
                current_version: current_version.clone(),
                latest_version: current_version.clone(),
                tag_name: format!("v{current_version}"),
                release_name: format!("v{current_version}"),
                tag_notes: String::new(),
                published_at: None,
                release_url: fallback_release_url,
                installer_url: None,
                installer_name: None,
                installer_size: None,
                error: Some(e),
            };
        }
    };

    let response = match client
        .get(&release_api_url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            return UpdateInfo {
                update_available: false,
                current_version: current_version.clone(),
                latest_version: current_version.clone(),
                tag_name: format!("v{current_version}"),
                release_name: format!("v{current_version}"),
                tag_notes: String::new(),
                published_at: None,
                release_url: fallback_release_url,
                installer_url: None,
                installer_name: None,
                installer_size: None,
                error: Some(format!("Unable to reach GitHub releases: {e}")),
            };
        }
    };

    if !response.status().is_success() {
        return UpdateInfo {
            update_available: false,
            current_version: current_version.clone(),
            latest_version: current_version.clone(),
            tag_name: format!("v{current_version}"),
            release_name: format!("v{current_version}"),
            tag_notes: String::new(),
            published_at: None,
            release_url: fallback_release_url,
            installer_url: None,
            installer_name: None,
            installer_size: None,
            error: Some(format!("GitHub API responded with HTTP {}", response.status())),
        };
    }

    let release: GitHubReleaseResponse = match response.json().await {
        Ok(r) => r,
        Err(e) => {
            return UpdateInfo {
                update_available: false,
                current_version: current_version.clone(),
                latest_version: current_version.clone(),
                tag_name: format!("v{current_version}"),
                release_name: format!("v{current_version}"),
                tag_notes: String::new(),
                published_at: None,
                release_url: fallback_release_url,
                installer_url: None,
                installer_name: None,
                installer_size: None,
                error: Some(format!("Failed to parse GitHub release response: {e}")),
            };
        }
    };

    let tag_name = if release.tag_name.is_empty() {
        format!("v{current_version}")
    } else {
        release.tag_name.clone()
    };
    let latest_version = normalize_version(&tag_name);
    let update_available = is_newer_version(&latest_version, &current_version);

    let installer_asset = release
        .assets
        .as_ref()
        .and_then(|assets| assets.iter().find(|a| a.name.to_lowercase().ends_with(".exe")));

    let git_tag_notes = fetch_annotated_tag_notes(&client, &tag_name).await;
    let release_body = release.body.unwrap_or_default().trim().to_string();
    let tag_notes = git_tag_notes
        .or_else(|| {
            if release_body.is_empty() {
                None
            } else {
                Some(release_body)
            }
        })
        .unwrap_or_else(|| "No release notes provided.".to_string());

    UpdateInfo {
        update_available,
        current_version,
        latest_version,
        tag_name: tag_name.clone(),
        release_name: release.name.unwrap_or(tag_name),
        tag_notes,
        published_at: release.published_at,
        release_url: if release.html_url.is_empty() {
            fallback_release_url
        } else {
            release.html_url
        },
        installer_url: installer_asset.map(|a| a.browser_download_url.clone()),
        installer_name: installer_asset.map(|a| a.name.clone()),
        installer_size: installer_asset.map(|a| a.size),
        error: None,
    }
}

pub async fn download_and_install_update(
    app: &AppHandle,
    installer_url: String,
    installer_name: Option<String>,
) -> ActionResult {
    if !installer_url.starts_with("https://github.com/")
        && !installer_url.starts_with("https://objects.githubusercontent.com/")
    {
        return ActionResult {
            ok: false,
            message: "Refused download from untrusted URL.".to_string(),
            account: None,
        };
    }

    let safe_name: String = installer_name
        .unwrap_or_else(|| "RiotAccountSwitcher-Update.exe".to_string())
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let dest_path: PathBuf = std::env::temp_dir().join(&safe_name);
    let tmp_part: PathBuf = std::env::temp_dir().join(format!("{safe_name}.part"));

    let emit_progress = |progress: UpdateDownloadProgress| {
        let _ = app.emit("updater:progress", &progress);
    };

    let version = app.package_info().version.to_string();
    let client = match build_github_client(&version, 300) {
        Ok(c) => c,
        Err(e) => {
            emit_progress(UpdateDownloadProgress {
                phase: "error".to_string(),
                percent: 0,
                downloaded_bytes: 0,
                total_bytes: 0,
                message: Some(e.clone()),
            });
            return ActionResult {
                ok: false,
                message: e,
                account: None,
            };
        }
    };

    let mut response = match client.get(&installer_url).send().await {
        Ok(r) if r.status().is_success() => r,
        Ok(r) => {
            let msg = format!("Download failed with HTTP {}", r.status());
            emit_progress(UpdateDownloadProgress {
                phase: "error".to_string(),
                percent: 0,
                downloaded_bytes: 0,
                total_bytes: 0,
                message: Some(msg.clone()),
            });
            return ActionResult {
                ok: false,
                message: msg,
                account: None,
            };
        }
        Err(e) => {
            let msg = format!("Update download failed: {e}");
            emit_progress(UpdateDownloadProgress {
                phase: "error".to_string(),
                percent: 0,
                downloaded_bytes: 0,
                total_bytes: 0,
                message: Some(msg.clone()),
            });
            return ActionResult {
                ok: false,
                message: msg,
                account: None,
            };
        }
    };

    let total_bytes = response.content_length().unwrap_or(0);
    let mut downloaded_bytes: u64 = 0;

    emit_progress(UpdateDownloadProgress {
        phase: "downloading".to_string(),
        percent: 0,
        downloaded_bytes: 0,
        total_bytes,
        message: None,
    });

    let mut file = match File::create(&tmp_part) {
        Ok(f) => f,
        Err(e) => {
            let msg = format!("Failed to create temp installer file: {e}");
            emit_progress(UpdateDownloadProgress {
                phase: "error".to_string(),
                percent: 0,
                downloaded_bytes: 0,
                total_bytes: 0,
                message: Some(msg.clone()),
            });
            return ActionResult {
                ok: false,
                message: msg,
                account: None,
            };
        }
    };

    loop {
        match response.chunk().await {
            Ok(Some(chunk)) => {
                if let Err(e) = file.write_all(&chunk) {
                    let _ = std::fs::remove_file(&tmp_part);
                    let msg = format!("Failed writing installer file: {e}");
                    emit_progress(UpdateDownloadProgress {
                        phase: "error".to_string(),
                        percent: 0,
                        downloaded_bytes: 0,
                        total_bytes: 0,
                        message: Some(msg.clone()),
                    });
                    return ActionResult {
                        ok: false,
                        message: msg,
                        account: None,
                    };
                }
                downloaded_bytes += chunk.len() as u64;
                let percent = if total_bytes > 0 {
                    ((downloaded_bytes.saturating_mul(100)) / total_bytes).min(100) as u8
                } else {
                    0
                };
                emit_progress(UpdateDownloadProgress {
                    phase: "downloading".to_string(),
                    percent,
                    downloaded_bytes,
                    total_bytes,
                    message: None,
                });
            }
            Ok(None) => break,
            Err(e) => {
                let _ = std::fs::remove_file(&tmp_part);
                let msg = format!("Download interrupted: {e}");
                emit_progress(UpdateDownloadProgress {
                    phase: "error".to_string(),
                    percent: 0,
                    downloaded_bytes: 0,
                    total_bytes: 0,
                    message: Some(msg.clone()),
                });
                return ActionResult {
                    ok: false,
                    message: msg,
                    account: None,
                };
            }
        }
    }

    drop(file);

    // Verify PE executable header ("MZ") before launching
    let mut header = [0u8; 2];
    let valid_pe = File::open(&tmp_part)
        .and_then(|mut f| f.read_exact(&mut header))
        .is_ok()
        && header == [0x4d, 0x5a];

    if !valid_pe {
        let _ = std::fs::remove_file(&tmp_part);
        let msg = "Downloaded file is not a valid Windows executable.".to_string();
        emit_progress(UpdateDownloadProgress {
            phase: "error".to_string(),
            percent: 0,
            downloaded_bytes: 0,
            total_bytes: 0,
            message: Some(msg.clone()),
        });
        return ActionResult {
            ok: false,
            message: msg,
            account: None,
        };
    }

    let _ = std::fs::remove_file(&dest_path);
    if let Err(e) = std::fs::rename(&tmp_part, &dest_path) {
        let _ = std::fs::remove_file(&tmp_part);
        let msg = format!("Failed to finalize downloaded installer: {e}");
        emit_progress(UpdateDownloadProgress {
            phase: "error".to_string(),
            percent: 0,
            downloaded_bytes: 0,
            total_bytes: 0,
            message: Some(msg.clone()),
        });
        return ActionResult {
            ok: false,
            message: msg,
            account: None,
        };
    }

    emit_progress(UpdateDownloadProgress {
        phase: "launching".to_string(),
        percent: 100,
        downloaded_bytes,
        total_bytes: if total_bytes > 0 {
            total_bytes
        } else {
            downloaded_bytes
        },
        message: Some("Launching installer...".to_string()),
    });

    if let Err(e) = Command::new(&dest_path).spawn() {
        let msg = format!("Failed to launch installer: {e}");
        emit_progress(UpdateDownloadProgress {
            phase: "error".to_string(),
            percent: 0,
            downloaded_bytes: 0,
            total_bytes: 0,
            message: Some(msg.clone()),
        });
        return ActionResult {
            ok: false,
            message: msg,
            account: None,
        };
    }

    let app_clone = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(350)).await;
        app_clone.exit(0);
    });

    ActionResult {
        ok: true,
        message: "Installer launched.".to_string(),
        account: None,
    }
}
