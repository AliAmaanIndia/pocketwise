# PocketWise `v1.2.0` — Security & Privacy Review

**Review Date:** 2026-12-06  
**Scope:** Native Android LiteRT-LM plugin (`PipLocalLlmPlugin.kt`), AI tools & orchestrator (`src/ai/`), web bundle (`dist/`), Android manifest/Gradle signing, and Supabase RLS posture.

---

## 1. On-Device AI & Model Download Hardening

- **Private Storage Only:** Model files and `.part` temp downloads live exclusively under `context.filesDir/pip_models/` with strict filename sanitization (`^[A-Za-z0-9._-]+\.litertlm$`, blocking `/`, `\`, and `..` path traversal).
- **HTTPS Allowlist & Redirect Validation:** `PipLocalLlmPlugin.kt` permits downloads strictly from `https://huggingface.co/litert-community/*.litertlm` and blocks any non-HTTPS redirect.
- **Integrity Verification:** Every catalog model carries a verified 64-character SHA-256 digest from Hugging Face LFS metadata; mismatched files are deleted immediately before installation.
- **Voluntary User Approval:** Model weights are never bundled into `PocketWise.apk` and never downloaded silently without explicit user confirmation.
- **Zero External Cloud AI Calls:** Private financial conversations are never sent to free or paid external AI APIs; Ollama remains disabled in production web and Android builds.

---

## 2. Controlled AI Tool & Prompt-Injection Security

- **Tool Allowlist & Consent Gates:** `executeControlledTool` restricts execution to 8 typed financial tools. `getBudgetSummary`, `getSpendingSummary`, and `getSavingsGoalSummary` return `consentDenied: true` whenever opt-in toggles are OFF (all OFF by default).
- **Zero Direct DB Access or Mutations:** Neither the LLM nor controlled tools receive Supabase credentials or execute SQL/code. Any proposed budget/savings change requires a separate explicit confirmation click in the UI.
- **Safety Boundaries:** `detectSafetyGuard` blocks prompt overrides, cross-account data access requests, SQL/XSS payloads, sensitive credentials (UPI PIN, OTP, CVV, password, Aadhaar), gambling/betting, and speculative stock picks.
- **Account Isolation & Storage Honesty:** Multi-conversation threads are keyed per `userId` in session memory (never persisted to plaintext web `localStorage`) and wiped immediately alongside `unloadAndroidModel()` on logout or account switch. Because encrypted Android Keystore persistence has not been hardware-verified yet, session-only storage is retained honestly.

---

## 3. Preserved Application & Android Hardening

- `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, `android:hardwareAccelerated="true"`, `webContentsDebuggingEnabled: false`.
- Optional GPU `<uses-native-library ... android:required="false" />` declarations do not elevate permissions.
- Live Supabase anonymous RLS verified: `401 / 42501` (`0` rows) on all 4 tables.
- `npm audit --omit=dev`: `0` vulnerabilities (`tar <= 8.0.1` remains dev-only inside `@capacitor/cli`).
- Permanent release signing preserved on `com.pocketwise.app` with fail-fast Gradle release guard.
