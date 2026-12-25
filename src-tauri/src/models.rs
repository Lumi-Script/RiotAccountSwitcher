use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum RankTier {
    Unranked,
    Iron,
    Bronze,
    Silver,
    Gold,
    Platinum,
    Emerald,
    Diamond,
    Master,
    Grandmaster,
    Challenger,
    ValUnranked,
    ValIron,
    ValBronze,
    ValSilver,
    ValGold,
    ValPlatinum,
    ValDiamond,
    ValAscendant,
    ValImmortal,
    ValRadiant,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum RankEmblemGame {
    League,
    Valorant,
    Both,
}

impl Default for RankEmblemGame {
    fn default() -> Self {
        Self::League
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum AccountLogo {
    #[serde(rename_all = "camelCase")]
    Rank { rank: RankTier },
    #[serde(rename_all = "camelCase")]
    Custom {
        file_name: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        data_url: Option<String>,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LaunchTarget {
    Riot,
    League,
}

impl Default for LaunchTarget {
    fn default() -> Self {
        Self::League
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AccountProfile {
    pub id: String,
    pub display_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub riot_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub login_username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub region: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub puuid: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
    pub logo: AccountLogo,
    #[serde(default)]
    pub launch_target: LaunchTarget,
    pub created_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_used_at: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shortcut_path: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedRiotSession {
    pub has_session: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub puuid: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub riot_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub game_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tag_line: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub login_username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub region: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_file: Option<String>,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    #[serde(default)]
    pub riot_client_path: String,
    #[serde(default)]
    pub default_launch_target: LaunchTarget,
    #[serde(default)]
    pub close_app_on_switch: bool,
    #[serde(default = "default_true")]
    pub sync_outgoing_tokens: bool,
    #[serde(default = "default_true")]
    pub kill_valorant_and_lor: bool,
    #[serde(default = "default_true")]
    pub auto_check_updates: bool,
    #[serde(default)]
    pub rank_emblem_game: RankEmblemGame,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            riot_client_path: String::new(),
            default_launch_target: LaunchTarget::League,
            close_app_on_switch: false,
            sync_outgoing_tokens: true,
            kill_valorant_and_lor: true,
            auto_check_updates: true,
            rank_emblem_game: RankEmblemGame::League,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PartialAppSettings {
    pub riot_client_path: Option<String>,
    pub default_launch_target: Option<LaunchTarget>,
    pub close_app_on_switch: Option<bool>,
    pub sync_outgoing_tokens: Option<bool>,
    pub kill_valorant_and_lor: Option<bool>,
    pub auto_check_updates: Option<bool>,
    pub rank_emblem_game: Option<RankEmblemGame>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStateSnapshot {
    pub accounts: Vec<AccountProfile>,
    pub active_account_id: Option<String>,
    pub settings: AppSettings,
    pub detected_session: DetectedRiotSession,
    pub riot_running: bool,
    pub pending_add_flow: bool,
    pub data_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessError {
    pub process: String,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KillProcessesResult {
    pub ok: bool,
    pub killed: Vec<String>,
    pub remaining: Vec<String>,
    pub errors: Vec<ProcessError>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SwitchResult {
    pub ok: bool,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub account: Option<AccountProfile>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub killed_processes: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub remaining_processes: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub registry_applied: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomImageInput {
    pub kind: String,
    pub value: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveAccountPayload {
    pub display_name: String,
    pub notes: Option<String>,
    pub logo: AccountLogo,
    pub custom_image_source: Option<CustomImageInput>,
    pub launch_target: LaunchTarget,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAccountPayload {
    pub id: String,
    pub display_name: String,
    pub notes: Option<String>,
    pub logo: AccountLogo,
    pub custom_image_source: Option<CustomImageInput>,
    pub launch_target: LaunchTarget,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActionResult {
    pub ok: bool,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub account: Option<AccountProfile>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutResult {
    pub ok: bool,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shortcut_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ico_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedLogoImage {
    pub path: String,
    pub data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub update_available: bool,
    pub current_version: String,
    pub latest_version: String,
    pub tag_name: String,
    pub release_name: String,
    pub tag_notes: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub published_at: Option<String>,
    pub release_url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub installer_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub installer_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub installer_size: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDownloadProgress {
    pub phase: String,
    pub percent: u8,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
}
