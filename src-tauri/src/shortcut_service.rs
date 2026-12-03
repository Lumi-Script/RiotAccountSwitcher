use std::fs;
use std::io::{BufWriter, Cursor};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use ico::{IconDir, IconDirEntry, IconImage, ResourceType};
use image::imageops::{overlay, FilterType};
use image::{DynamicImage, ImageFormat, RgbaImage};
use resvg::{tiny_skia, usvg};

use crate::models::{AccountLogo, AccountProfile, CustomImageInput, ShortcutResult};
use crate::ranks::get_rank_svg;

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const ICO_SIZES: [u32; 4] = [16, 32, 48, 256];

fn run_powershell_encoded(script: &str) -> Result<String, String> {
    let full_script = format!("$ProgressPreference = 'SilentlyContinue'\n{script}");
    let utf16_bytes: Vec<u8> = full_script
        .encode_utf16()
        .flat_map(|u| u.to_le_bytes())
        .collect();
    let encoded = BASE64_STANDARD.encode(utf16_bytes);

    let output = Command::new("powershell.exe")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-ExecutionPolicy",
            "Bypass",
            "-EncodedCommand",
            &encoded,
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .map_err(|e| format!("Failed to invoke PowerShell: {e}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            format!("PowerShell exited with status {}", output.status)
        } else {
            stderr
        });
    }

    Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

pub fn get_windows_desktop_path() -> PathBuf {
    if let Ok(out) = run_powershell_encoded("[Environment]::GetFolderPath('Desktop')") {
        if !out.is_empty() {
            return PathBuf::from(out);
        }
    }
    let home = std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("C:\\Users\\Public"));
    home.join("Desktop")
}

pub fn sanitize_shortcut_name(name: &str) -> String {
    let filtered: String = name
        .chars()
        .filter(|&c| {
            !matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*')
                && !(c as u32 <= 0x1f)
        })
        .collect();
    let collapsed = filtered.split_whitespace().collect::<Vec<_>>().join(" ");
    let trimmed = collapsed.trim_end_matches(['.', ' ']).trim();
    if trimmed.is_empty() {
        "Riot Account".to_string()
    } else {
        trimmed.to_string()
    }
}

fn is_svg_bytes(bytes: &[u8]) -> bool {
    if let Ok(text) = std::str::from_utf8(bytes) {
        let trimmed = text.trim_start();
        trimmed.starts_with("<svg") || trimmed.starts_with("<?xml")
    } else {
        false
    }
}

fn unpremultiply_rgba(premul: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(premul.len());
    for chunk in premul.chunks_exact(4) {
        let a = chunk[3];
        if a == 0 {
            out.extend_from_slice(&[0, 0, 0, 0]);
        } else if a == 255 {
            out.extend_from_slice(chunk);
        } else {
            let af = a as f32 / 255.0;
            let r = ((chunk[0] as f32 / af).round()).clamp(0.0, 255.0) as u8;
            let g = ((chunk[1] as f32 / af).round()).clamp(0.0, 255.0) as u8;
            let b = ((chunk[2] as f32 / af).round()).clamp(0.0, 255.0) as u8;
            out.extend_from_slice(&[r, g, b, a]);
        }
    }
    out
}

fn render_svg_to_rgba(svg_str: &str, size: u32) -> Result<Vec<u8>, String> {
    let opt = usvg::Options::default();
    let tree = usvg::Tree::from_str(svg_str, &opt)
        .map_err(|e| format!("Failed to parse SVG: {e}"))?;

    let svg_size = tree.size();
    let scale_x = size as f32 / svg_size.width().max(1.0);
    let scale_y = size as f32 / svg_size.height().max(1.0);
    let scale = scale_x.min(scale_y);
    let draw_w = svg_size.width() * scale;
    let draw_h = svg_size.height() * scale;
    let tx = (size as f32 - draw_w) / 2.0;
    let ty = (size as f32 - draw_h) / 2.0;

    let mut pixmap = tiny_skia::Pixmap::new(size, size)
        .ok_or_else(|| "Failed to allocate pixel buffer".to_string())?;
    let transform = tiny_skia::Transform::from_scale(scale, scale).post_translate(tx, ty);
    resvg::render(&tree, transform, &mut pixmap.as_mut());

    Ok(unpremultiply_rgba(pixmap.data()))
}

fn render_raster_to_rgba(bytes: &[u8], size: u32) -> Result<Vec<u8>, String> {
    let img = image::load_from_memory(bytes)
        .map_err(|e| format!("Failed to decode custom image: {e}"))?;
    let resized = img.resize(size, size, FilterType::Lanczos3).to_rgba8();
    let mut canvas = RgbaImage::new(size, size);
    let dx = ((size - resized.width()) / 2) as i64;
    let dy = ((size - resized.height()) / 2) as i64;
    overlay(&mut canvas, &resized, dx, dy);
    Ok(canvas.into_raw())
}

fn rgba_to_png_bytes(rgba: Vec<u8>, size: u32) -> Result<Vec<u8>, String> {
    let img = RgbaImage::from_raw(size, size, rgba)
        .ok_or_else(|| "Invalid RGBA buffer size".to_string())?;
    let mut out = Vec::new();
    DynamicImage::ImageRgba8(img)
        .write_to(&mut Cursor::new(&mut out), ImageFormat::Png)
        .map_err(|e| format!("Failed to encode PNG: {e}"))?;
    Ok(out)
}

pub fn save_custom_logo_file(
    icons_dir: &Path,
    account_id: &str,
    source: &CustomImageInput,
) -> Result<(String, String), String> {
    fs::create_dir_all(icons_dir).map_err(|e| format!("Failed to create icons dir: {e}"))?;

    let input_bytes = if source.kind == "path" {
        fs::read(&source.value).map_err(|e| format!("Failed to read image file: {e}"))?
    } else {
        let Some(idx) = source.value.find(";base64,") else {
            return Err("Invalid custom image data URL.".to_string());
        };
        let b64 = &source.value[idx + ";base64,".len()..];
        BASE64_STANDARD
            .decode(b64)
            .map_err(|e| format!("Invalid base64 image data: {e}"))?
    };

    let rgba = if is_svg_bytes(&input_bytes) {
        let svg_str = std::str::from_utf8(&input_bytes)
            .map_err(|e| format!("Invalid UTF-8 SVG: {e}"))?;
        render_svg_to_rgba(svg_str, 256)?
    } else {
        render_raster_to_rgba(&input_bytes, 256)?
    };

    let normalized_png = rgba_to_png_bytes(rgba, 256)?;
    let file_name = format!("{account_id}.png");
    let dest_path = icons_dir.join(&file_name);
    fs::write(&dest_path, &normalized_png)
        .map_err(|e| format!("Failed to write custom logo PNG: {e}"))?;

    let data_url = format!(
        "data:image/png;base64,{}",
        BASE64_STANDARD.encode(&normalized_png)
    );
    Ok((file_name, data_url))
}

pub fn load_custom_logo_data_url(icons_dir: &Path, file_name: &str) -> Option<String> {
    let full_path = icons_dir.join(file_name);
    let buf = fs::read(full_path).ok()?;
    Some(format!(
        "data:image/png;base64,{}",
        BASE64_STANDARD.encode(buf)
    ))
}

pub fn generate_account_ico(
    icons_dir: &Path,
    account_id: &str,
    logo: &AccountLogo,
) -> Result<PathBuf, String> {
    fs::create_dir_all(icons_dir).map_err(|e| format!("Failed to create icons dir: {e}"))?;

    let mut icon_dir = IconDir::new(ResourceType::Icon);

    match logo {
        AccountLogo::Rank { rank } => {
            let svg = get_rank_svg(*rank, 256);
            for size in ICO_SIZES {
                let rgba = render_svg_to_rgba(&svg, size)?;
                let icon_image = IconImage::from_rgba_data(size, size, rgba);
                let entry = IconDirEntry::encode(&icon_image)
                    .map_err(|e| format!("Failed to encode ICO entry: {e}"))?;
                icon_dir.add_entry(entry);
            }
        }
        AccountLogo::Custom { file_name, .. } => {
            let custom_bytes = fs::read(icons_dir.join(file_name))
                .map_err(|e| format!("Failed to read custom logo '{file_name}': {e}"))?;
            for size in ICO_SIZES {
                let rgba = render_raster_to_rgba(&custom_bytes, size)?;
                let icon_image = IconImage::from_rgba_data(size, size, rgba);
                let entry = IconDirEntry::encode(&icon_image)
                    .map_err(|e| format!("Failed to encode ICO entry: {e}"))?;
                icon_dir.add_entry(entry);
            }
        }
    }

    let ico_path = icons_dir.join(format!("{account_id}.ico"));
    let file = fs::File::create(&ico_path)
        .map_err(|e| format!("Failed to create ICO file: {e}"))?;
    let mut writer = BufWriter::new(file);
    icon_dir
        .write(&mut writer)
        .map_err(|e| format!("Failed to write ICO file: {e}"))?;

    Ok(ico_path)
}

pub fn create_desktop_shortcut(
    account: &AccountProfile,
    icons_dir: &Path,
    target_exe_path: &Path,
    working_directory: &Path,
) -> ShortcutResult {
    let desktop_dir = get_windows_desktop_path();
    if let Err(e) = fs::create_dir_all(&desktop_dir) {
        return ShortcutResult {
            ok: false,
            message: format!("Failed to access Desktop folder: {e}"),
            shortcut_path: None,
            ico_path: None,
        };
    }

    let ico_path = match generate_account_ico(icons_dir, &account.id, &account.logo) {
        Ok(p) => p,
        Err(e) => {
            return ShortcutResult {
                ok: false,
                message: e,
                shortcut_path: None,
                ico_path: None,
            };
        }
    };

    let safe_name = sanitize_shortcut_name(&account.display_name);
    let shortcut_path = desktop_dir.join(format!("{safe_name}.lnk"));

    // Remove previous shortcut if the account was renamed
    if let Some(old_path) = &account.shortcut_path {
        let old = PathBuf::from(old_path);
        if old != shortcut_path {
            let _ = fs::remove_file(old);
        }
    }

    let args = format!("--switch \"{}\"", account.id);
    let ps_escape = |val: &str| format!("'{}'", val.replace('\'', "''"));

    let target_str = target_exe_path.to_string_lossy();
    let working_str = working_directory.to_string_lossy();
    let shortcut_str = shortcut_path.to_string_lossy();
    let ico_loc = format!("{},0", ico_path.to_string_lossy());

    let ps_script = format!(
        "$WshShell = New-Object -ComObject WScript.Shell\n\
         $Shortcut = $WshShell.CreateShortcut({shortcut})\n\
         $Shortcut.TargetPath = {target}\n\
         $Shortcut.Arguments = {args}\n\
         $Shortcut.WorkingDirectory = {workdir}\n\
         $Shortcut.IconLocation = {icon}\n\
         $Shortcut.Description = {desc}\n\
         $Shortcut.Save()\n",
        shortcut = ps_escape(&shortcut_str),
        target = ps_escape(&target_str),
        args = ps_escape(&args),
        workdir = ps_escape(&working_str),
        icon = ps_escape(&ico_loc),
        desc = ps_escape(&account.display_name),
    );

    match run_powershell_encoded(&ps_script) {
        Ok(_) => ShortcutResult {
            ok: true,
            message: format!("Desktop shortcut \"{safe_name}\" created."),
            shortcut_path: Some(shortcut_str.into_owned()),
            ico_path: Some(ico_path.to_string_lossy().into_owned()),
        },
        Err(e) => ShortcutResult {
            ok: false,
            message: e,
            shortcut_path: None,
            ico_path: None,
        },
    }
}

pub fn remove_account_icon_assets(icons_dir: &Path, account: &AccountProfile) {
    let _ = fs::remove_file(icons_dir.join(format!("{}.ico", account.id)));
    if let AccountLogo::Custom { file_name, .. } = &account.logo {
        if !file_name.is_empty() {
            let _ = fs::remove_file(icons_dir.join(file_name));
        }
    }
}
