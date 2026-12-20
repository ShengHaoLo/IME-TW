# IME-TW Beta Preview operations

Status: operational runbook proposal. No deployment or Vercel project setting is changed by this document.

## Goals

- Keep pull-request validation deterministic and inexpensive.
- Use Vercel Preview only for selected review candidates.
- Preserve SSO/deployment protection.
- Never deploy production from an experimental branch.

## Known project constraints

- Dedicated Vercel project: `ime-tw-beta`.
- The project was configured as a separate Beta project with SSO protection enabled.
- Recent automatic Preview deployments from experimental PRs exceeded the Vercel Hobby daily deployment allowance (>100/day), so deployments were rejected with `api-deployments-free-per-day`.
- The GitHub Actions Playwright suite already tests a local static server and is the required browser regression gate. It does not require Vercel credentials or protected Preview access.

The exact current Vercel project settings and deployment history must be re-read before any settings change. If access cannot be verified, stop and report the blocker; do not weaken protection.

## Proposed deployment policy

1. Every PR runs unit tests, dictionary/data validation and local Playwright browser regression in GitHub Actions.
2. Experimental branches do not need a Vercel Preview deployment to pass CI.
3. Only the integration branch or a specifically selected release-candidate SHA may request a Preview.
4. Preview creation is manual/approved and quota-aware. No automatic retry after a quota rejection.
5. Verify the deployment's Git commit SHA, state, target and protection before sharing its URL.
6. Keep Preview access restricted to authorized users. Never paste passwords, tokens or session cookies into chat, issues, logs or artifacts.

## Safe acceptance checklist

- [ ] Confirm team/project identity and current protection configuration.
- [ ] Confirm production branch remains `main`.
- [ ] Confirm `gh-pages` publishing remains isolated from the Beta Preview workflow.
- [ ] Configure/verify a single Preview trigger path without disabling SSO.
- [ ] Verify one selected Preview against its exact source SHA before sharing.
- [ ] Document quota/cooldown handling and an explicit stop condition.
- [ ] Confirm all PR checks pass without requiring Vercel.

## Current limitation

Vercel API reads for project/deployment state were denied in the current execution context (HTTP 403). No CLI session was available as a verified fallback. Therefore this branch must not change Vercel settings or claim a fresh Preview is available. The existing local browser harness remains the validated test path.

## Non-goals

No production deployment, no change to production domains/targets, no SSO bypass, no token handling in chat, and no repeated deployment retries.
