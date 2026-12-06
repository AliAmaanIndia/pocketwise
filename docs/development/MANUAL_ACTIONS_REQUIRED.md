# Manual Actions Required Checklist (`v1.2.0` Experimental AI RC)

All code implementation, native Kotlin LiteRT-LM integration, 31 automated unit/benchmark tests (53+ AI scenarios), production web build, Capacitor sync, and signed CI compilation are complete. Only physical-device hardware tests and optional production release steps require your hands:

- [ ] **Download & Install Signed `v1.2.0` (`versionCode 5`) Experimental AI RC APK:**
  - Download `PocketWise-Android-APK` from the latest green GitHub Actions run on `feature/android-apk` and install over `v1.1.0` / `v1.0.2` (confirm Android prompts **Update** with matching signing certificate).
- [ ] **Physical Android On-Device LiteRT-LM Verification (Required before promoting `v1.2.0` to stable):**
  1. Open **Ask Pip → AI Model** (or **Profile → On-Device AI Model Manager**) and check the detected Device RAM, Free Storage, and Recommended Tier.
  2. Voluntarily download the model matching your phone's RAM (start with **Qwen 3.5 0.8B · 487 MB** on 4 GB+ RAM, **Qwen 2.5 1.5B · 1.60 GB** on 6 GB+ RAM, or **Gemma 4 E2B IT · 2.59 GB** on 8 GB+ RAM) over Wi-Fi; confirm progress bar, SHA-256 verification, and `Offline Ready` badge.
  3. Tap **Load On-Device AI** and test real multi-turn English + Hinglish conversations (e.g., `"I have 500 rupees and my friends are asking me to go out, but I also want to save"` → `"150 is for transport"`), token streaming, **Stop**, **Regenerate**, airplane-mode offline chat, and **Remove Model**.
  4. Record actual observed latency, TTFT, and RAM behavior on your phone before promoting `v1.2.0` beyond Experimental RC.
- [ ] **Two-Account Live Cloud & Privacy Check:**
  - Verify expenses/budgets/goals CRUD, opt-in Pip privacy toggles (OFF by default), individual conversation deletion, and clean wipe on logout/account switch.
- [ ] **Optional Web Production Merge:**
  - `main` remains untouched. Open a PR on GitHub only when you are ready to promote a release to Vercel.
