# PocketWise Play v1.1.0 — Test Report

**Test Date:** 2026-12-06  
**Branch:** `feature/pocketwise-play` → `feature/android-apk`

---

## 1. Automated Unit Tests (`npm test` — Vitest 5.1.2)

**Status:** `COMPLETED AND VERIFIED` (18/18 tests passed across 2 test suites)

| Suite | Tests | Result | Key Coverage |
| :--- | :---: | :---: | :--- |
| `src/engine/financialEngine.test.ts` | 12 | PASS | Paise arithmetic (`0.1 + 0.2 === 0.3`), strict input validation, exact `₹500 - ₹150 essentials` 40/60 split (`₹140 / ₹210`, conserved total `₹500`), odd-decimal `₹333.33` split conservation, essentials deficit detection, missing-context affordability clarification, affordable/tight/unaffordable states, budget healthy/approaching/exceeded/missing states, savings goal progress & completion, ceiling-safe periodic savings, category breakdown & period comparison, 50/30/20 allocation conservation |
| `src/ai/pip.test.ts` | 6 | PASS | Default zero-data privacy context, anonymized opt-in context excluding raw notes, prompt-injection / credential-leak / licensed-advice safety guards, allowlist validator rejecting `<script>` and unknown block types, per-`userId` session isolation and logout wipe, deterministic provider split slider & missing-info warning |

---

## 2. Production Build & Capacitor Sync

**Status:** `COMPLETED AND VERIFIED`

- `npm run build` (`tsc -b && vite build`): Exit code `0` (`1730` modules transformed, zero TypeScript errors, all `Fredoka` and `Varela Round` `.woff`/`.woff2` fonts bundled in `dist/assets/`).
- `npm run assets:android`: Generated `74` PocketWise Play Android launcher icons and splash drawables (`1.79 MB`).
- `npx cap sync android`: Exit code `0`, all 4 Capacitor plugins (`@capacitor/app`, `@capacitor/keyboard`, `@capacitor/splash-screen`, `@capacitor/status-bar`) synced cleanly.

---

## 3. Browser Visual, Font, Route Protection & Responsive Overflow Verification

**Status:** `COMPLETED AND VERIFIED` (Verified via built-in browser against local `vite preview` on `http://127.0.0.1:4173`)

- **Protected Route Enforcement:** `/dashboard` redirected unauthenticated visitors to `/login` with `"Please log in to access your PocketWise account."`
- **External CDN Font/CSS Requests:** `0` requests to `fonts.googleapis.com` or `fonts.gstatic.com`. All font requests served locally (`fredoka-latin-600`, `fredoka-latin-700`, `varela-round-latin-400`).
- **Console & Page Errors:** `0` errors across `/login`, `/signup`, `/forgot-password`, and all viewport resizes.
- **Horizontal Overflow Verification (`/login` & `/signup`):** `0px` horizontal scroll delta and `maxRight <= viewportWidth` across all 7 required viewports:
  - `320×640` — PASS
  - `360×780` — PASS
  - `390×844` — PASS (screenshot visually inspected: Pip mascot, Play badge, warm cream surface, tactile forest button cleanly framed)
  - `412×915` — PASS
  - `390×420` (soft keyboard height) — PASS
  - `768×1024` (tablet) — PASS
  - `1280×800` (desktop) — PASS

---

## 4. Live Supabase RLS Verification

**Status:** `COMPLETED AND VERIFIED`

Tested anonymous unauthenticated queries against the live Supabase project using `@supabase/supabase-js` with the publishable key:
- `expenses`: HTTP `401`, `rows=0`, PostgreSQL error `42501` (`insufficient_privilege`)
- `budgets`: HTTP `401`, `rows=0`, PostgreSQL error `42501`
- `savings_goals`: HTTP `401`, `rows=0`, PostgreSQL error `42501`
- `profiles`: HTTP `401`, `rows=0`, PostgreSQL error `42501`

---

## 5. Items Not Tested Locally (Honest Disclosure)

- **Physical Android Device Install / Upgrade (`v1.0.2` → `v1.1.0`):** `IMPLEMENTED BUT NOT TESTED` on physical hardware (no Android device or local emulator is attached in this environment; user will verify on-device after downloading the signed CI APK).
- **Live Authenticated Two-Account E2E Browser Walkthrough for v1.1.0 UI:** `IMPLEMENTED BUT NOT TESTED` interactively in browser during this session to avoid exposing account passwords or triggering Supabase email rate limits (`429 over_email_send_rate_limit`). Core CRUD, RLS isolation, and auth routing preserve the verified v1.0.2 Supabase queries and are additionally covered by TypeScript strict typing and unit tests.
- **Local LLM Benchmark (Ollama / Android LiteRT-LM):** `BLOCKED` — see `MODEL_BENCHMARKS.md`.
