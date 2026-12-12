#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use enigo::{Direction, Enigo, Key, Keyboard, Settings};
mod device;

fn map_key(input: &str) -> Result<Key, String> {
    let name = input.trim().to_ascii_lowercase();
    let key = match name.as_str() {
        "ctrl" | "control" => Key::Control,
        "alt" | "option" => Key::Alt,
        "shift" => Key::Shift,
        "cmd" | "command" | "meta" | "super" | "win" => Key::Meta,
        "enter" | "return" => Key::Return,
        "tab" => Key::Tab,
        "esc" | "escape" => Key::Escape,
        "space" => Key::Space,
        "backspace" => Key::Backspace,
        "delete" => Key::Delete,
        "up" => Key::UpArrow,
        "down" => Key::DownArrow,
        "left" => Key::LeftArrow,
        "right" => Key::RightArrow,
        "home" => Key::Home,
        "end" => Key::End,
        "pageup" => Key::PageUp,
        "pagedown" => Key::PageDown,
        "playpause" => Key::MediaPlayPause,
        "nexttrack" => Key::MediaNextTrack,
        "prevtrack" => Key::MediaPrevTrack,
        "mute" => Key::VolumeMute,
        "volumeup" => Key::VolumeUp,
        "volumedown" => Key::VolumeDown,
        _ => {
            if let Some(n) = name.strip_prefix('f').and_then(|s| s.parse::<u8>().ok()) {
                match n {
                    1 => Key::F1,
                    2 => Key::F2,
                    3 => Key::F3,
                    4 => Key::F4,
                    5 => Key::F5,
                    6 => Key::F6,
                    7 => Key::F7,
                    8 => Key::F8,
                    9 => Key::F9,
                    10 => Key::F10,
                    11 => Key::F11,
                    12 => Key::F12,
                    _ => return Err(format!("Unsupported key: {input}")),
                }
            } else if name.chars().count() == 1 {
                Key::Unicode(name.chars().next().unwrap())
            } else {
                return Err(format!("Unsupported key: {input}"));
            }
        }
    };
    Ok(key)
}

#[tauri::command]
fn send_hotkey(combo: String) -> Result<(), String> {
    let parts: Vec<&str> = combo.split('+').collect();
    if parts.is_empty() || parts.len() > 5 {
        return Err("Hotkey must contain 1–5 keys".into());
    }
    let keys: Vec<Key> = parts.iter().map(|p| map_key(p)).collect::<Result<_, _>>()?;
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    for key in &keys[..keys.len() - 1] {
        enigo
            .key(*key, Direction::Press)
            .map_err(|e| e.to_string())?;
    }
    let result = enigo
        .key(*keys.last().unwrap(), Direction::Click)
        .map_err(|e| e.to_string());
    for key in keys[..keys.len() - 1].iter().rev() {
        let _ = enigo.key(*key, Direction::Release);
    }
    result
}

#[tauri::command]
fn type_text(value: String) -> Result<(), String> {
    if value.len() > 16_384 {
        return Err("Text exceeds 16 KiB".into());
    }
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| e.to_string())?;
    enigo.text(&value).map_err(|e| e.to_string())
}

#[tauri::command]
fn open_target(target: String, kind: String) -> Result<(), String> {
    if target.is_empty() || target.len() > 2048 {
        return Err("err_invalid_target".into());
    }
    if kind == "url" {
        let parsed = url::Url::parse(&target).map_err(|e| e.to_string())?;
        if !matches!(parsed.scheme(), "http" | "https" | "mailto") {
            return Err("err_url_scheme".into());
        }
    } else if kind == "app" {
        let path = std::path::Path::new(&target);
        if !path.is_absolute() || !path.exists() {
            return Err("err_app_path".into());
        }
    } else {
        return Err("err_target_type".into());
    }
    opener::open(&target).map_err(|e| e.to_string())
}

const MAX_SCRIPT_ARGS: usize = 32;
const MAX_SCRIPT_ARG_LEN: usize = 4096;

/// Checks a script request. The program must be an existing absolute file and the arguments
/// are passed one by one: nothing is ever interpreted by a shell.
fn check_script(program: &str, args: &[String]) -> Result<(), String> {
    if program.is_empty() || program.len() > 2048 || program.contains('\0') {
        return Err("err_script_path".into());
    }
    let path = std::path::Path::new(program);
    if !path.is_absolute() {
        return Err("err_script_relative".into());
    }
    if !path.is_file() {
        return Err("err_script_not_found".into());
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    if ext == "bat" || ext == "cmd" {
        // Windows runs these through cmd.exe, which re-parses arguments.
        return Err("err_script_batch".into());
    }
    if args.len() > MAX_SCRIPT_ARGS
        || args
            .iter()
            .any(|a| a.len() > MAX_SCRIPT_ARG_LEN || a.contains('\0'))
    {
        return Err("err_script_args".into());
    }
    Ok(())
}

#[tauri::command]
fn run_script(program: String, args: Vec<String>) -> Result<(), String> {
    check_script(&program, &args)?;
    let mut child = std::process::Command::new(&program)
        .args(&args)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .map_err(|e| e.to_string())?;
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}

/// How this installation can update itself: "auto" (Windows installer, macOS app, AppImage) or
/// "manual" (any other Linux install, e.g. the .deb, which Tauri cannot replace in place).
fn install_kind(os: &str, appimage: bool) -> &'static str {
    if os == "linux" && !appimage {
        "manual"
    } else {
        "auto"
    }
}

#[tauri::command]
fn update_install_kind() -> &'static str {
    install_kind(std::env::consts::OS, std::env::var_os("APPIMAGE").is_some())
}

fn main() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_process::init());
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());
    builder
        .manage(device::DeviceRuntime::default())
        .invoke_handler(tauri::generate_handler![
            send_hotkey,
            type_text,
            open_target,
            update_install_kind,
            run_script,
            device::list_decks,
            device::connect_deck,
            device::disconnect_deck,
            device::display_deck
        ])
        .run(tauri::generate_context!())
        .expect("error while running Decklight");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn deb_is_manual_appimage_and_others_are_auto() {
        assert_eq!(install_kind("linux", false), "manual");
        assert_eq!(install_kind("linux", true), "auto");
        assert_eq!(install_kind("windows", false), "auto");
        assert_eq!(install_kind("macos", false), "auto");
    }

    #[test]
    fn rejects_unknown_and_unbounded_shortcuts() {
        assert!(map_key("Ctrl").is_ok());
        assert!(map_key("F12").is_ok());
        assert!(map_key("F99").is_err());
        assert!(map_key("Shell").is_err());
    }

    #[test]
    fn script_checks_reject_unsafe_requests() {
        let exe = std::env::current_exe().unwrap();
        let exe = exe.to_str().unwrap();
        assert!(check_script(exe, &["a b".into(), "$(x); y".into()]).is_ok());
        assert!(check_script("", &[]).is_err());
        assert!(check_script("relative/script.sh", &[]).is_err());
        assert!(check_script("/nonexistent/script.sh", &[]).is_err());
        assert!(check_script(exe, &vec!["a".to_string(); 33]).is_err());
        assert!(check_script(exe, &["x".repeat(4097)]).is_err());
        assert!(check_script(exe, &["a\0b".into()]).is_err());
        assert!(check_script("/tmp\0/x", &[]).is_err());
    }

    #[test]
    fn batch_files_are_refused_whatever_the_case() {
        let dir = std::env::temp_dir().join(format!("decklight-bat-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        for name in ["run.bat", "run.BAT", "run.cmd", "run.Cmd"] {
            let file = dir.join(name);
            std::fs::write(&file, "echo hi").unwrap();
            assert_eq!(
                check_script(file.to_str().unwrap(), &[]),
                Err("err_script_batch".to_string()),
                "{name}"
            );
        }
        let ok = dir.join("run.sh");
        std::fs::write(&ok, "echo hi").unwrap();
        assert!(check_script(ok.to_str().unwrap(), &[]).is_ok());
        assert_eq!(
            check_script(dir.join("missing.bat").to_str().unwrap(), &[]),
            Err("err_script_not_found".to_string())
        );
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[cfg(unix)]
    #[test]
    fn script_runs_without_shell_interpretation() {
        let dir = std::env::temp_dir().join(format!("decklight-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let out = dir.join("out; touch injected");
        assert!(run_script("/usr/bin/touch".into(), vec![out.to_string_lossy().into()]).is_ok());
        std::thread::sleep(std::time::Duration::from_millis(500));
        assert!(out.exists());
        assert!(!dir.join("injected").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
