# Engine latency baseline

Captured by GitHub Actions on `ubuntu-latest` after dictionary loading, using 150 warm samples per case following 25 warm-up calls. Times are milliseconds. These are diagnostic measurements for same-runner comparisons, not mobile-device performance or application cold-start latency.

| Profile | Node 20 p50 | Node 20 p95 | Node 22 p50 | Node 22 p95 |
|---|---:|---:|---:|---:|
| Mandarin (`taiwan`) | 0.077 | 0.214 | 0.203 | 0.469 |
| Hokkien (`tsui2`) | 0.085 | 0.196 | 0.237 | 0.445 |
| Hakka (`shui`) | 0.284 | 0.483 | 0.590 | 0.664 |
| Amis (`cecay`) | 0.083 | 0.160 | 0.188 | 0.257 |
| English (`hel`) | 0.089 | 0.186 | 0.255 | 0.419 |

All five benchmark cases returned their expected candidate on both Node versions.

## Run metadata

- Node 20: v20.20.2; workflow run [50624965751](https://github.com/ShengHaoLo/IME-TW/actions/runs/50624965751).
- Node 22: v22.24.0; workflow run [50624965751](https://github.com/ShengHaoLo/IME-TW/actions/runs/50624965751).
- PR validation rerun: [50624969809](https://github.com/ShengHaoLo/IME-TW/actions/runs/50624969809).

## Interpretation

- Candidate lookup warm p95 stayed below 0.7 ms on these GitHub-hosted runners.
- Hakka `shui` was the slowest of the five sampled cases, but remained below 0.7 ms p95.
- First-query latency is reported in the workflow artifacts; it occurs after dictionary loading and must not be described as process cold start.
- These figures are a structural-extraction baseline. Compare future measurements on the same runner class and Node version; do not extrapolate directly to Android devices.
