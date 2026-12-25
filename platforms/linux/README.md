# Linux IBus / Fcitx5 adapter

**Status: design scaffold — no installable engine package yet.**

## Native entry point
Implement IBus first as the initial Linux integration. Use the IBus engine lifecycle and D-Bus signals for focus, key processing, preedit, auxiliary text, lookup table, and commit. Add a separate Fcitx5 addon/adapter rather than assuming IBus compatibility means Fcitx5 compatibility.

## Contract mapping
- Engine enable / focus / surrounding-text updates → `initialize` / `focus`.
- Key events → `key`; preedit → `composition-update`.
- Lookup table movement and selection → `candidate-move` / `candidate-select`.
- Commit / reset → `commit` / `cancel`.
- Sensitive input purpose → `secure-field`; do not persist text or learning signals.

## Build / validation
Requires Linux development packages for IBus (and separately Fcitx5), D-Bus, compiler toolchain, and packaging metadata. Test GNOME, KDE, Wayland, X11, GTK, Qt, Chromium and terminal applications. Provide distribution packages only after ABI and dependency compatibility checks. This directory is documentation scaffolding, not a compiled engine.
