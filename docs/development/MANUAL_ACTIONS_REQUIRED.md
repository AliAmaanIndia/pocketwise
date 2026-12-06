# Manual Actions Required Checklist (`MANUAL_ACTIONS_REQUIRED.md`)

Everything that could be implemented, built, unit-tested, browser-tested, and synced autonomously is complete. Only hardware-bound or human-controlled verification steps remain:

- [ ] **Download & Install Signed Release APK (`v1.1.0`, `versionCode 4`):**
  1. Open the GitHub Actions run for `feature/android-apk` and download the **`PocketWise-Android-APK`** artifact (`PocketWise.apk`).
  2. Install `PocketWise.apk` directly over your existing permanently signed `v1.0.2` installation on your Android phone (confirm Android prompts **Update**, not a signature conflict).
- [ ] **On-Device Physical Android Verification:**
  - Verify vertical touch scrolling across Home, Activity, Add Expense, Budgets, Savings Goals, Analytics, Ask Pip, and Profile.
  - Verify soft keyboard behavior on Add Expense note field, Edit modals, and Ask Pip composer (bottom nav hides while typing).
  - Verify Android hardware/gesture Back button closes modals first, returns to Home from secondary tabs, and minimizes cleanly from Home.
  - Verify Supabase email deep-link callback (`com.pocketwise.app://auth/callback`) if testing a new signup or password reset.
- [ ] **Two-Account Live Cloud Smoke Test (Web or Android):**
  - Sign in with Account A, log an expense + update budget + create a savings goal + test Ask Pip privacy toggles, then log out and sign in with Account B to confirm zero cross-account leakage and clean Pip session wipe.
- [ ] **Optional Local LLM Benchmarking (Only if desired later):**
  - Start Ollama Desktop interactively on Windows (`ollama pull gemma3:1b`) and test with `npm run dev` using synthetic prompts only.
- [ ] **Optional Production Web Merge (Only when YOU decide):**
  - `main` was intentionally left untouched. When you are ready to deploy `v1.1.0` to Vercel (`https://pocketwise-mu-five.vercel.app/`), review and open a PR from `feature/android-apk` into `main` on GitHub.
