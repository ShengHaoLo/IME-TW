# Windows Text Services Framework adapter

**Status: design scaffold — no registered TSF text service yet.**

## Native entry point
Implement a COM text service around TSF interfaces, starting with `ITfTextInputProcessor` / `ITfTextInputProcessorEx`, `ITfThreadMgrEventSink`, and composition/edit-session interfaces. Use TSF edit sessions for all document mutations; never write directly to a focused application's document.

## Contract mapping
- Activate / focus / compartment changes → `initialize`, `focus`, and capability state.
- Keystrokes → `key`; preedit → `composition-update`.
- Candidate navigation and selection → `candidate-move` / `candidate-select`.
- Text commit and deletion → `commit` / `delete-backward` through valid edit sessions.
- Password/sensitive context → `secure-field`; clear user-specific composition and disable learning.

## Build / validation
Requires Visual Studio with Windows SDK and C++ toolchain, COM registration, architecture-specific x64/ARM64 builds, installer/signing strategy, and UI Automation tests. Test Notepad, Office, Edge/Chromium, Electron, UWP/WinUI and secure fields. This directory is documentation scaffolding, not a compiled TSF service.
