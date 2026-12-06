# PocketWise Play — Release Notes (`v1.2.0` — Experimental AI Release Candidate)

**Version:** `v1.2.0` (`versionCode 5`)  
**Application ID:** `com.pocketwise.app` (permanently signed upgrade over `v1.1.0` / `v1.0.2`)  
**Release Status:** **Experimental AI Release Candidate** — native LiteRT-LM on-device inference compiles cleanly in CI and awaits real physical Android hardware testing before promotion to stable.

---

## What's New in `v1.2.0`

### 1. Native Android On-Device AI Runtime (Google LiteRT-LM)
- Added `PipLocalLlmPlugin.kt` using pinned `com.google.ai.edge.litertlm:litertlm-android:0.18.1` with background-thread loading, GPU-with-CPU fallback, live token streaming, cancellation, timeout watchdog, and low-memory lifecycle cleanup.
- Added the **AI Model Manager** inside both **Profile** and **Ask Pip** with voluntary downloads, resumable progress, SHA-256 integrity verification, offline-ready status, and safe model removal for 3 ungated Apache 2.0 models (`Qwen 3.5 0.8B · 487 MB`, `Qwen 2.5 1.5B · 1.60 GB`, `Gemma 4 E2B IT · 2.59 GB`).

### 2. Smarter Multi-Turn Pip with Controlled Financial Tools
- Pip now maintains structured conversation memory (available funds, essentials, goals, timeframes, income timing, and asked questions) so it remembers facts across turns without repeating answered questions.
- Understands natural English, Hindi, Hinglish, shorthand (`2k`), and common spelling mistakes.
- Runs 8 restricted, typed, consent-gated financial tools backed by PocketWise's integer-paise `financialEngine.ts`.

### 3. Upgraded Conversational Interface & Honest Fallback
- Added streaming display, Stop generation, Copy response, Regenerate response, Remembered Facts chips, Multi-Conversation History switcher (create/switch/delete individual chats), and visual proportional comparison bars.
- Unmistakable mode badge distinguishes **Generative On-Device AI (LiteRT-LM)** from **Fallback Mode — Guided Financial Assistant (Deterministic)**.
