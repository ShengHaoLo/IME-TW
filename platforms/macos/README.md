# macOS InputMethodKit adapter

**Status: design scaffold — no installable input method bundle yet.**

## Native entry point
Implement an InputMethodKit bundle with an `IMKServer` and an `IMKInputController`. Map key events to the shared engine, maintain marked text and selection ranges, and show candidates in an input-method candidate window. The containing preference app should configure languages, dialects, keyboard mode, and local data.

## Contract mapping
- Controller activation / client change → `focus` and `initialize`.
- Key events → `key`; preedit changes → `composition-update`.
- Candidate movement / selection → `candidate-move` / `candidate-select`.
- Final text → `commit`; Escape / client deactivation → `cancel` / `blur`.
- Secure input clients must clear composition and disable learning.

## Build / validation
Requires macOS, Xcode, an InputMethodKit bundle target, Info.plist registration, signing/notarization decisions, and install/enable instructions. Test TextEdit, Safari, Chromium, Electron, terminal apps, VoiceOver, and hardware keyboard layouts. This directory is documentation scaffolding, not a compiled bundle.
