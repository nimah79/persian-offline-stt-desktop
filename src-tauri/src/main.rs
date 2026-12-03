#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.iter().any(|arg| {
        matches!(
            arg.as_str(),
            "--transcribe" | "-t" | "--list-langs" | "--help" | "-h"
        )
    }) {
        if let Err(error) = persian_stt_lib::headless::run(&args) {
            eprintln!("ava: {error}");
            std::process::exit(1);
        }
        return;
    }
    persian_stt_lib::run()
}
