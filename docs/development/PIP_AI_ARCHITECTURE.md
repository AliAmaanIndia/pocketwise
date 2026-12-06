# Pip AI Architecture (`PIP_AI_ARCHITECTURE.md`)

**Version:** `1.1.0`  
**Core Principle:** Privacy-first, locally executed, math-verified, and strictly honest about model capabilities.

---

## 1. Layered Architecture

```
User Input (AskPipScreen)
   │
   ▼
[1] Safety & Prompt-Injection Guard (src/ai/responseValidator.ts)
    • Blocks prompt override attempts, SQL/code injection, credential leaks, licensed advice
   │
   ▼
[2] Opt-In Privacy Context Filter (src/ai/privacyContext.ts)
    • Defaults ALL 3 toggles to OFF (0 financial data shared)
    • Strips userId, email, display name, and raw transaction notes
   │
   ▼
[3] Provider Orchestrator (src/ai/pipOrchestrator.ts)
    ├── Deterministic Guided Assistant (src/ai/providers/deterministicProvider.ts)  [ACTIVE DEFAULT]
    ├── Android On-Device LLM Adapter (src/ai/providers/androidLocalProvider.ts)  [HONEST UNAVAILABLE]
    └── Dev-Only Local Ollama Adapter (src/ai/providers/ollamaProvider.ts)        [DEV WEB ONLY]
   │
   ▼
[4] Deterministic Financial Engine (src/engine/financialEngine.ts)
    • Integer-paise exact math (conservation invariant on splits & allocations)
    • Never fabricates balances or income; returns explicit clarification states
   │
   ▼
[5] Structured Response Allowlist Validator (src/ai/responseValidator.ts)
    • Validates against 11 allowlisted block types only
    • Re-validates slider/budget math and strips unsafe HTML/JS/SQL
   │
   ▼
[6] Account-Isolated In-Memory Store (src/ai/conversationStore.ts)
    • Keyed by userId, NEVER written to plaintext localStorage
    • Wiped immediately on logout or account switch
```

---

## 2. Allowlisted Structured UI Blocks (`src/ai/types.ts`)

1. `text` — Plain conversational guidance
2. `clarifying_question` — Focused 1–2 question follow-up when required numbers are missing
3. `single_choice` — Tappable quick-reply pills
4. `monetary_comparison` — Before/after rupee comparison tiles
5. `spend_save_slider` — Live interactive Decision Simulator slider backed by `calculateSpendSaveSplit`
6. `budget_breakdown` — Conserved 50/30/20 allocation view backed by `calculateBudgetAllocation`
7. `savings_progress` — Goal progress & ceiling-safe periodic savings pace
8. `calculation_result` — Structured verdict (`positive`, `caution`, `warning`, `neutral`) with tabular metrics
9. `proposed_plan` — Draft plan with **Save Draft** and explicit-confirmation **Apply to My Account**
10. `missing_info_warning` — Transparent notice when required numbers are absent
11. `privacy_notice` — Transparent opt-in privacy explanation & credential safety reminder

---

## 3. Provider Honesty & Future Android On-Device LLM Path

- **Active in v1.1.0 Web & Android APK:** `Guided Financial Assistant (Deterministic)`. It is explicitly labeled as deterministic in the UI (`AskPipScreen` and `ProfileScreen`) and never marketed as a generative LLM.
- **No External Cloud AI:** Private financial conversations are never sent to external cloud LLM APIs.
- **Android On-Device LLM Path (`androidLocalProvider.ts`):** Designed for a future Capacitor native plugin integrating Google **LiteRT-LM** (formerly MediaPipe LLM Inference) with a user-initiated download of a quantized small model (e.g., **Gemma 3 1B INT4**, ~550–700 MB) stored in app-private storage (`filesDir`) on devices with ≥6 GB RAM. Multi-GB model weights are never bundled inside `PocketWise.apk`.
