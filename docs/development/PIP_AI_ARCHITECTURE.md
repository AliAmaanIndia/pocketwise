# Pip AI Architecture — PocketWise `v1.2.0` (Experimental AI Release Candidate)

**Version:** `1.2.0` (`versionCode 5`, branch `feature/pip-intelligence`)  
**Native Runtime:** Google LiteRT-LM Android SDK (`com.google.ai.edge.litertlm:litertlm-android:0.18.1`, Kotlin `2.4.10`)  
**Core Principle:** Privacy-first local execution, verified deterministic financial math, explicit opt-in context, and transparent fallback labeling.

---

## 1. End-to-End Architecture

```
User Input (AskPipScreen — English, Hindi, Hinglish, typos)
   │
   ▼
[1] Safety, Credential, Licensed-Advice & Prompt-Injection Guard
    (src/ai/responseValidator.ts)
    • Blocks prompt overrides, SQL/HTML injection, cross-account requests,
      UPI PIN/OTP/password sharing, gambling, and speculative investment picks
   │
   ▼
[2] Structured Multi-Turn Conversation Memory & NLU
    (src/ai/conversationMemory.ts)
    • Extracts & remembers availableFunds, upcomingEssentials, essentialLabel,
      purchasePrice, savingsTarget, currentSaved, timeframe, incomeTiming,
      language (en/hi/hinglish), askedQuestions (zero repeated questions),
      and detects contradictory updates calmly
   │
   ▼
[3] Controlled, Consent-Gated Financial Tool Layer
    (src/ai/tools/financialTools.ts -> src/engine/financialEngine.ts)
    • Allowlisted tools ONLY:
      getBudgetSummary, getSpendingSummary, getSavingsGoalSummary (consent-gated)
      calculateAffordability, calculateSpendSaveAllocation, calculateSavingsPlan,
      compareBudgetScenarios, calculateRemainingBudget (integer-paise pure math)
    • Zero DB credentials, zero direct DB writes, zero arbitrary code execution
   │
   ▼
[4] Hybrid Execution Orchestrator (src/ai/pipOrchestrator.ts)
    ├── Android On-Device LiteRT-LM Engine (PipLocalLlmPlugin.kt) [WHEN INSTALLED]
    │     • Real token streaming via Capacitor events (llmToken / llmComplete / llmError)
    │     • Grounded with verified engine facts + compact memory + opted-in context
    │     • GPU with automatic CPU fallback, timeout watchdog, AbortController cancel
    │     • Memory pressure reclamation (ComponentCallbacks2 onLowMemory / onTrimMemory)
    ├── Local Dev Ollama Provider (ollamaProvider.ts) [DEV WEB ONLY, OFF IN PROD/APK]
    └── Guided Financial Assistant (deterministicProvider.ts) [ALWAYS-ON FALLBACK]
          • Used automatically when model is not downloaded, device unsupported,
            downloading, low memory, or inference fails
          • Explicitly labeled "Fallback Mode — Guided Financial Assistant (Deterministic)"
   │
   ▼
[5] Structured Response Allowlist Validator (src/ai/responseValidator.ts)
    • Merges streamed LLM conversational prose with verified interactive cards
      (spend_save_slider, monetary_comparison, budget_breakdown, proposed_plan)
    • Any cloud budget/goal change requires separate explicit user confirmation
```

---

## 2. Native Android Capacitor Plugin (`PipLocalLlmPlugin.kt`)

Registered in `MainActivity.java` and bridged via `src/ai/native/pipLocalLlmBridge.ts`:

- **Device Capability Checks:** Inspects `ActivityManager.MemoryInfo` (total/available RAM + `lowMemory`), `StatFs` free private storage, 64-bit `arm64-v8a` ABI, and Android API level (`>= 26`).
- **Voluntary Model Manager (`ModelManagerCard.tsx`):**
  - Displays curated ungated Apache 2.0 `.litertlm` models (`Qwen 3.5 0.8B`, `Qwen 2.5 1.5B`, `Gemma 4 E2B IT`) with exact byte sizes, RAM/storage requirements, download progress, pause/resume (`HTTP Range`), cancel, and removal.
  - Strict HTTPS allowlist (`https://huggingface.co/litert-community/*.litertlm`) and streaming **SHA-256 verification** before atomic rename into app-private `context.filesDir/pip_models/`.
  - Multi-GB model weights are **never** bundled into `PocketWise.apk` and **never** downloaded silently without explicit user confirmation.
- **Session & Storage Isolation (`conversationStore.ts`):**
  - Supports multiple named conversation threads per authenticated Supabase `userId` (create, switch, delete individual conversation, clear all).
  - Retained in session-only memory (no plaintext web `localStorage` persistence; Android Keystore encrypted persistence is deferred until physical hardware verification can be run). Wiped + native model unloaded on logout/account switch.
