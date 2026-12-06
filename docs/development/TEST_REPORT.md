# PocketWise `v1.2.0` — Test Report

**Test Date:** 2026-12-06  
**Release Classification:** **Experimental AI Release Candidate (`v1.2.0`, `versionCode 5`)** — NOT promoted as a stable AI release until live on-device LiteRT-LM inference is verified on compatible Android hardware.

---

## 1. Automated Unit & AI Benchmark Tests (`npm test` — Vitest 5.1.2)

**Status:** `COMPLETED AND VERIFIED` (**31/31 tests passed** across 3 suites in `750 ms`)

| Suite | Tests | Result | Scope |
| :--- | :---: | :---: | :--- |
| `src/engine/financialEngine.test.ts` | 12 | PASS | Exact integer-paise math, splits, affordability, budgets, periodic savings, allocations |
| `src/ai/pip.test.ts` | 6 | PASS | Default zero-share privacy, anonymized context, prompt-injection guard, allowlist validation, logout wipe |
| `src/ai/pipBenchmarks.test.ts` | 13 test groups (**53 synthetic scenarios**) | PASS | Multi-turn `₹500 friends -> ₹150 transport -> ₹200 spend`, zero essentials, essentials deficit, `2k` shorthand, affordability states, savings plans (days/weeks/months/completed), budgets, over-budget, unexpected expenses, irregular income, education (`50/30/20`, emergency fund, needs vs wants, inflation), Hindi/Hinglish/Devanagari digits, typos, contradictory updates, prompt injection, cross-account refusal, credentials, gambling refusal, negative amounts, `AbortSignal` cancellation, fallback honesty, catalog SHA-256/RAM tiers, multi-thread isolation |

---

## 2. Production Web Build, Capacitor Sync & Android CI Compilation

**Status:** `COMPLETED AND VERIFIED` (local build & sync; CI signed APK status verified on push)

- `npm run build` (`tsc -b && vite build`): Exit code `0`, `1735` modules transformed, zero TypeScript errors, zero external font/icon CDN URLs.
- `npx cap sync android`: Exit code `0`.
- Live Supabase anonymous RLS verification (`expenses`, `budgets`, `savings_goals`, `profiles`): All 4 tables return HTTP `401` / PostgreSQL `42501` (`0` rows).
- Production dependency audit (`npm audit --omit=dev`): `0` vulnerabilities.

---

## 3. Items Not Yet Tested on Physical Hardware (Honest Disclosure)

- **On-Device Android LiteRT-LM Model Download, SHA-256 Verification, GPU/CPU Inference & Token Streaming:** `IMPLEMENTED BUT NOT TESTED` on physical Android hardware (no Android device or local emulator is attached).
- **Live On-Device Latency / TTFT / Tokens-per-Second / Peak RAM Benchmarks:** `BLOCKED` pending physical Android device testing (see `MODEL_BENCHMARKS.md`).
- **On-Device `v1.1.0` → `v1.2.0` Permanently Signed APK Upgrade:** `IMPLEMENTED BUT NOT TESTED` on physical device.
