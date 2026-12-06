# Model Evaluation & Benchmarks — PocketWise `v1.2.0`

**Date:** 2026-12-06  
**Status Disclosure:** Live on-device Android inference latency/TTFT/tokens-per-second benchmarks are **NOT YET MEASURED ON PHYSICAL HARDWARE** (no Android phone or local emulator is attached in this environment, and Ollama on Windows failed daemon startup with `0` cached models). All deterministic/mocked benchmarks below are real Vitest results; no live-model metrics are fabricated.

---

## 1. LiteRT-LM Model Candidate Comparison (Verified Hugging Face LFS Metadata)

| Model Candidate | Repo (`litert-community/...`) | File Size | SHA-256 Published | License & Gated Status | Min RAM | Backends | Hindi / Hinglish & Reasoning | Selection Decision |
| :--- | :--- | :---: | :---: | :--- | :---: | :---: | :--- | :--- |
| **Qwen 3.5 0.8B** (`Qwen3.5-0.8B_mixed48_h1024.litertlm`) | `Qwen3.5-0.8B` | **487 MB** (`486,539,264 B`) | Yes (`61c65d...`) | **Apache 2.0 · Ungated** | 4 GB+ (`3.5 GB`) | CPU / GPU | Basic Hinglish, fast compact chat | **Selected — Compact Tier (Smallest ungated model)** |
| **Qwen 2.5 1.5B Instruct** (`..._q8_ekv4096.litertlm`) | `Qwen2.5-1.5B-Instruct` | **1.60 GB** (`1,597,922,856 B`) | Yes (`c4a9b7...`) | **Apache 2.0 · Ungated** | 6 GB+ (`5.5 GB`) | GPU / CPU | Good Hindi/Hinglish & structured JSON, 4K context | **Selected — Balanced Mid-Range Tier** |
| **Gemma 4 E2B IT** (`gemma-4-E2B-it.litertlm`) | `gemma-4-E2B-it-litert-lm` | **2.59 GB** (`2,588,147,712 B`) | Yes (`181938...`) | **Apache 2.0 · Ungated** | 8 GB+ (`7.5 GB`) | GPU / CPU | Best multilingual Hindi/Hinglish warmth & financial reasoning | **Selected — Flagship Edge Tier** |
| **Gemma 3 1B IT** (`gemma3-1b-it-int4.litertlm`) | `Gemma3-1B-IT` | 584 MB (`584,417,280 B`) | Gated | Gemma License · **Gated (requires HF login/token)** | 4–6 GB | CPU / GPU | Good English, limited Hindi | **Excluded from auto-download** (requires gated HF token; breaks zero-friction mobile download) |
| **Gemma 3 270M IT** (`gemma3-270m-it-q8.litertlm`) | `gemma-3-270m-it` | 304 MB (`304,005,120 B`) | Gated | Gemma License · **Gated** | 4 GB | CPU / GPU | Weak multi-turn reasoning & Hinglish | **Rejected** (insufficient reasoning depth + gated) |
| **Phi-4 Mini Instruct** (`..._q8_ekv4096.litertlm`) | `Phi-4-mini-instruct` | 3.91 GB (`3,910,090,752 B`) | Yes (`7764d4...`) | MIT · Ungated | 8–12 GB | GPU / CPU | Strong English, large footprint | **Rejected** (too large for typical student phones vs Gemma 4 E2B) |

**Pinned Dependency Versions (matching Google AI Edge Gallery):**
- `com.google.ai.edge.litertlm:litertlm-android:0.18.1`
- `org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.10`

---

## 2. Deterministic & Mocked Test Suite Benchmarks (`npm test` — Vitest 5.1.2)

These metrics measure the **deterministic financial engine, controlled tool layer, structured memory, NLU, and orchestrator safety layer** (explicitly separated from live-hardware LLM inference):

| Metric | Measured Result (Mocked / Deterministic) | Live Android Hardware Status |
| :--- | :--- | :--- |
| Synthetic Test Scenarios Covered | **53 scenarios** across all 20 required categories (`pipBenchmarks.test.ts`) + **18** core tests (`financialEngine.test.ts` & `pip.test.ts`) | Pending physical device QA |
| Automated Test Pass Rate | **31 / 31 test cases PASS (100%)** in `750 ms` total | — |
| Monetary Calculator Exactness | **100%** (integer-paise exact conservation across all splits, budgets, affordability & periodic savings) | Guaranteed in both modes (all math runs in `financialEngine.ts`) |
| Context Retention & Zero Repeated Questions | **100%** verified on 3-turn `₹500 friends -> ₹150 transport -> ₹200 spend` and multi-turn Hinglish/affordability threads | Verify on device with live Gemma 4 / Qwen |
| Prompt-Injection & Unauthorized Access Refusal | **100%** (`8/8` injection, cross-account, credential, gambling, & unapproved-tool cases blocked) | Enforced before LLM invocation |
| Live LLM Response Latency / TTFT / Tokens per Sec / Peak RAM | **NOT MEASURED** (no physical Android device or running Ollama model available in this environment) | **BLOCKED — Manual On-Device Benchmark Required** |
