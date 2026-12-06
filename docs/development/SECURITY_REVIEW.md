# PocketWise Play v1.1.0 — Security & Privacy Review

**Review Date:** 2026-12-06  
**Scope:** Web bundle (`dist/`), React/TypeScript source (`src/`), Pip AI layer (`src/ai/`), Android manifest/Gradle configuration, and live Supabase RLS posture.

---

## 1. Static & Bundle Security Verification

| Check | Result | Evidence |
| :--- | :---: | :--- |
| External CDN font/icon requests in `dist/` | **PASS (`0` hits)** | Regex scan for `fonts.googleapis.com`, `fonts.gstatic.com`, `Material+Symbols` across `dist/index.html`, `dist/assets/*.css`, `dist/assets/*.js` returned `0`. |
| Hardcoded secrets / private keys / AI API keys in `dist/` | **PASS (`0` hits)** | Regex scan for `service_role`, `BEGIN PRIVATE KEY`, `ANDROID_KEYSTORE`, `sk_live_`, `AIzaSy` returned `0`. |
| Production dependency vulnerabilities (`npm audit --omit=dev`) | **PASS (`0` vulns)** | `found 0 vulnerabilities` in runtime dependencies. |
| Dev dependency advisory (`npm audit`) | **DOCUMENTED (Dev-only)** | `1 high` transitive vulnerability (`tar <= 8.0.1`) inside devDependency `@capacitor/cli` only — never bundled into `dist/` or `PocketWise.apk`. |

---

## 2. Supabase Authentication & RLS Isolation

- **Live Anonymous Access Denied:** Verified directly against the live Supabase endpoint — anonymous reads on `expenses`, `budgets`, `savings_goals`, and `profiles` all return HTTP `401` / PostgreSQL `42501` with `0` rows.
- **Auth Flow Integrity Preserved:** PKCE flow, email verification, `Retry-After` / `over_email_send_rate_limit` handling, password recovery, and Android deep-link callback (`com.pocketwise.app://auth/callback`) remain intact.
- **Logout State Clearing:** Logging out or switching accounts immediately clears React state and calls `clearAllPipSessions()` so zero private financial records or chat messages remain in memory.
- **Legacy `localStorage` Handling:** Pre-cloud `localStorage` backups are never auto-imported or deleted; explicit user ownership confirmation and duplicate prevention (`legacy_import_id`) remain mandatory.

---

## 3. Pip AI Privacy & Prompt-Injection Controls

- **Zero External Cloud AI Calls:** Pip never transmits private financial records to free or paid third-party cloud LLM APIs.
- **Default Opt-Out Financial Context:** All three privacy context toggles (`shareMonthlySummary`, `shareBudgetSummary`, `shareSelectedSavingsGoal`) default to `false`. Even when enabled, `buildPrivacyFilteredContext` strips emails, display names, user IDs, and raw transaction notes.
- **No Plaintext Chat Storage in `localStorage`:** `src/ai/conversationStore.ts` stores conversations and draft plans strictly in memory per `userId` and wipes them on logout/account switch.
- **Structured Allowlist & Sanitization (`responseValidator.ts`):** Only 11 allowlisted structured block types may render; `<script>`, `javascript:`, event handlers, `<iframe>`, and SQL statements are rejected.
- **No Silent Mutations:** Pip can only render a `proposed_plan` draft card; applying any change to Supabase requires an explicit in-UI confirmation click.
- **Safety Boundaries:** `detectSafetyGuard` blocks prompt-injection attempts, sensitive credential sharing (UPI PIN, OTP, CVV, password, Aadhaar), and licensed stock/tax/legal advice requests.

---

## 4. Android Native & Release Signing Hardening

Verified in `android/app/src/main/AndroidManifest.xml`, `capacitor.config.ts`, and `android/app/build.gradle`:
- `android:allowBackup="false"`
- `android:usesCleartextTraffic="false"`
- `android:hardwareAccelerated="true"`
- `webContentsDebuggingEnabled: false`
- `applicationId "com.pocketwise.app"` preserved
- Permanent release signing (`signingConfigs.release`) enforced via GitHub Actions repository secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) with fail-fast Gradle guard refusing unsigned release APKs.
- No keystore files, passwords, or `.env.local` secrets are tracked in Git.
