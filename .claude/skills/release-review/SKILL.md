---
name: release-review
description: Review GOMZO changes before they go live. Runs the website tests, build, secret scan, cross-account access check and the app checks, then reports what passed and what needs a human decision. Use before pushing to main or when asked for a release review.
disable-model-invocation: true
---

# Release review for GOMZO

Run these from the repository root, in order. Stop at the first failure, explain it in plain words, and fix it only if the user asks.

## 1. What changed
- `git status` and `git diff --stat origin/main` to list changed files.
- Flag anything touching payments (`app/api/bookings/payment`, `app/api/payments`, `lib/gateway*`, `lib/cashfree*`), sign-in (`app/google-auth.ts`, `app/api/auth`), guest IDs (`lib/guest-id*`) or the worker (`worker/index.ts`). These need a careful read, not just green checks.

## 2. Website
- `npm test`: every test must pass. A test that breaks because a source file gained an import needs its stub updated, not deleted.
- `npm run build`
- `npm run scan:secrets`: nothing secret in the browser bundle or in tracked files.
- `npm audit --omit=dev --audit-level=critical`

## 3. Nobody can reach another guest's data
- Start the site with `npm run dev`, open it once, make one booking while signed in at `/signin-with-chatgpt`.
- `python3 scripts/access-check.py`: it adds a second signed-in user and tries the first guest's booking and home on every API. Any `LEAK!` line is a release blocker.

## 4. App
- `cd mobile && npx tsc --noEmit && npx expo lint`
- After the push, the **Build Android app** and **App emulator test** workflows must pass. Their screenshots are on the `e2e-shots` branch.

## 5. After deploy
- Run the Perf probe workflow with the label `smoke` (put `smoke` in `perf-label.txt` and push, or start it from the Actions tab). It checks every main page, the admin site, the APIs, photos and browser errors on the live site.

## Report
Give one short list: each step with pass or fail, anything that needs the owner to decide, and the links to the workflow runs. Do not send emails or messages to users as part of a release.
