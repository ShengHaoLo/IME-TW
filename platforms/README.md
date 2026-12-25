# Native platform integration

**Status: integration framework / scaffolding. Not yet installable native IMEs.**

The existing PWA and Android host remain supported. Native system-wide input requires a platform adapter that translates OS text-input lifecycle events into the versioned contract in `src/platform-bridge.js`. The language engine remains the source of truth; native shells must not reimplement phonology, dictionaries, ranking, or user-learning policy. Hosts should call the platform-neutral façade in `src/engine-service.js`, which delegates to the existing `src/engine.js` APIs.

## Platform strategy

| Platform | Native integration | Text lifecycle | Important constraints |
|---|---|---|---|
| iOS / iPadOS | UIKit Custom Keyboard Extension (`UIInputViewController`) | `UITextDocumentProxy`, document context, insertion/deletion | Host may disable third-party keyboards; secure fields and phone-number fields reject custom keyboards; limited height; full access is optional and must not be required for offline typing |
| macOS | InputMethodKit (`IMKInputController`, input method bundle) | marked text, candidates, commit, selection range | Requires macOS host app / input method bundle, signing and user enablement; test across AppKit and supported Electron/Chromium apps |
| Windows | Text Services Framework (TSF) text service | composition, edit sessions, candidate UI, focus/document manager | COM lifecycle, apartment/threading and edit-session rules; sign and package architecture-specific binaries |
| Linux | IBus engine first; Fcitx5 adapter | D-Bus engine lifecycle, surrounding text, commit and preedit | Distribution-specific packaging; test IBus and Fcitx5 separately, including Wayland and X11 |

## Shared contract

- Protocol: `ime-tw.host`, version 1.
- Implementation and validation: `src/platform-bridge.js`.
- Messages are JSON-compatible envelopes with `protocol`, `version`, `type`, and `payload`.
- Native → engine messages include key/text/spacebar, candidate selection, focus/blur, language and secure-field state.
- Engine → native messages include composition/marked-text updates, candidate-list/window updates, commit, deletion and caret movement.
- Composition updates are not commits. Native hosts must commit only on an explicit commit message.
- A secure-field event must immediately disable personalized learning and must not persist composing text.
- Host capability negotiation is required; do not assume marked text, surrounding-text access, candidate windows, or full access.
- No key logging, telemetry, or network dependency is permitted for keystroke processing.

## Engine / host dependency boundary

- Native host adapters own OS event translation, focus, marked text, candidate-window presentation, secure-field signals, and commit/delete operations.
- `src/platform-bridge.js` owns the versioned host message envelope and validation; it does not import UI or OS APIs.
- `src/platform-session-controller.js` validates host-to-engine direction, serializes asynchronous messages in arrival order, coordinates the injected session adapter, queries candidates through the shared service, and emits composition / candidate / commit responses. It owns no OS APIs, UI, dictionary loading, persistence, or phonology.
- The injected session adapter owns key interpretation, composition state, Dachen sequencing, tone behavior, commit state, and platform lifecycle. Its snapshot contract is `{ buffer, order?, selectedIndex? }`; it implements `dispatch(message, context)`, `commit(text, context)`, and `cancel(context)`.
- `src/engine-service.js` is the host-facing façade. It receives dictionaries and language priority through injected callbacks and exposes candidate generation / next-word prediction.
- `src/engine.js` remains the shared implementation of phonology-aware lookup, candidate ranking, typo handling, and prediction.
- `src/app.js` (web / Android WebView) now uses the same façade. This prevents native hosts from growing a parallel candidate pipeline.
- Dictionary loading, persistent user learning, and OS lifecycle remain outside the engine service and controller. The controller coordinates the injected session adapter with candidate lookup; platform adapters still own OS text APIs and must enforce the secure-field context before any learning or persistence. UI and storage concerns must not move into the engine.

Dependency direction: native host → platform bridge → platform session controller → injected session adapter + engine service → shared engine. The controller now connects validated host messages to the engine service for candidate lookup. Actual keystroke interpretation and composition remain in the injected session adapter; no native platform adapter is supplied by this change. The browser / Android app uses the engine service directly while retaining its own UI and persistence.

## Native projects

Each platform directory documents its entry point, lifecycle mapping, build requirements, and validation checklist. The directories are intentionally marked as scaffolding until native project files are built and exercised on their target OS.

## Recommended implementation order

1. **macOS and Linux desktop adapters**: fastest route to validate physical keyboard, composition, candidate navigation, and shared engine lifecycle.
2. **Windows TSF**: implement a native COM text service and verify edit-session correctness.
3. **iOS keyboard extension**: implement a compact UIKit keyboard, container app settings, App Group configuration, and extension-safe offline assets.

This order is a delivery recommendation, not a claim that the later platforms are less important.

## Build and test status

Run `npm test` for bridge, session-controller, and engine-service contract tests. Native builds are not yet configured because this repository currently has no Xcode project, Windows TSF solution, or Linux IBus/Fcitx5 package. Native builds and real system-wide typing must be added to CI and verified on matching operating systems before a platform is marked supported.


## Composition state boundary

The shared application shell now delegates the composing buffer and its two Dachen interaction flags (implicit first-tone entered, candidate-selection armed) to `src/composition-state.js`.

The module exposes validated state operations and immutable snapshots. It deliberately does not interpret key sequences, normalize phonology, rank candidates, render UI, persist user data, or call native APIs. The web/Android shell currently adapts the existing UI-facing `state` getters to this module, so this is an incremental ownership extraction rather than a full event-handler rewrite.

Native session adapters remain responsible for translating each operating system's text lifecycle and key events into the shared composition semantics. The module does not itself provide an OS text-input implementation.


## Host text-input adapter boundary

The browser / Android application shell routes editor operations through `src/host-text-input.js`. The adapter provides a shared port for commit, backward deletion, caret movement, composing-text updates, previous-character / text-before-caret queries, the Android input-method picker, and explicit clipboard export capability.

- Browser mode wraps the existing textarea and dispatches the same input event after text mutations.
- Android mode forwards to the existing `window.AndroidIME` bridge methods without renaming or changing the bridge contract.
- The adapter does not own composition state, keyboard events, DOM rendering, dictionaries, ranking, storage, or learning policy.
- This is a concrete browser / Android host adapter only; it does not constitute an iOS, macOS, Windows, or Linux native implementation.

Run `npm test` to execute the adapter contract tests alongside the existing regression suite.
