# iOS / iPadOS Custom Keyboard Extension

**Status: design scaffold — no installable extension target yet.**

## Native entry point
Create an Xcode Keyboard Extension target whose principal controller subclasses `UIInputViewController`. Use `textDocumentProxy` for insertion, deletion, cursor movement, and document-context hints. The containing app owns language/dialect settings and shares only necessary preferences through an App Group.

## Contract mapping
- Extension start / trait changes → `initialize` and capability negotiation.
- Key press / long press / swipe → `key` / `spacebar` / candidate navigation.
- Preedit changes → `composition-update`; selected text → `commit`.
- `textDocumentProxy` context and keyboard appearance changes → host lifecycle state.
- Secure text entry or unsupported keyboard type → immediately clear composition and disable learning.

## Restrictions and privacy
- Do not require Open Access for core typing, dictionary lookup, or candidate generation.
- Keep dictionaries bundled/on-device. No network call per keystroke.
- Respect host-app restrictions, secure fields, limited keyboard height, and user-selected keyboard order.
- Test password fields, numeric/email fields, dictation, hardware keyboards, rotation, split keyboard, and VoiceOver.

## Build / validation
Requires macOS with Xcode and an Apple Developer signing setup for device installation. Add a containing app, Keyboard Extension target, App Group entitlement, extension-safe assets, and UI tests. This directory is documentation scaffolding, not an Xcode project.
