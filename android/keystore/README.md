# Fixed debug signing key

`debug.p12.b64` is a PKCS#12 keystore (base64-encoded so it can be
committed as text), decoded at build time by `android/app/build.gradle`
and used to sign debug (and release) builds.

Why: GitHub Actions runners are ephemeral, so the default debug
keystore was regenerated on every CI run. Each APK had a different
signature and Android refused to install it over the previous version
(INSTALL_FAILED_UPDATE_INCOMPATIBLE). A fixed key makes every build
installable as an update.

This is a public debug key (password `android`, alias
`androiddebugkey`) — it provides install continuity, not identity
security. Do not use it for Play Store release signing; use a private
upload key kept in CI secrets for that.
