# Local AI Model Investigation & Benchmarks (`MODEL_BENCHMARKS.md`)

**Date:** 2026-12-06  
**Host Environment:** Windows workstation (no local Android SDK/emulator, no physical Android device attached)

---

## 1. Local Ollama Discovery Status

**Status:** `BLOCKED` (Host Ollama server could not initialize in the headless shell & no local models are cached)

### Observed Evidence
1. Executable discovered at `C:\Users\Amaan\AppData\Local\Programs\Ollama\ollama.exe` (Ollama `v0.40.21`).
2. `http://127.0.0.1:11434/api/tags` returned connection refused (`not running`).
3. Running `ollama list` attempted to auto-launch the Ollama Windows desktop daemon and failed with:
   `Failed to start: Unable to init instance: Unspecified error` / `Error: timed out waiting for server to start`.
4. Inspecting `C:\Users\Amaan\.ollama\models\manifests` confirmed **0 downloaded models** are currently cached locally.

Because no local generative model runtime was active in this environment, **no fabricated latency, tokens/sec, or generative accuracy numbers are reported.**

---

## 2. Deterministic Engine & Guided Assistant Verification Benchmarks

**Status:** `COMPLETED AND VERIFIED`

| Component | Test Suite | Result | Execution Time |
| :--- | :--- | :---: | :---: |
| `financialEngine.ts` (paise conservation, affordability, splits, periodic savings, allocations) | `src/engine/financialEngine.test.ts` (12 tests) | **12 / 12 PASS** | `64–108 ms` |
| `pipOrchestrator.ts` + `deterministicProvider.ts` + `responseValidator.ts` + `privacyContext.ts` | `src/ai/pip.test.ts` (6 tests) | **6 / 6 PASS** | `32–38 ms` |

---

## 3. Recommended Candidate Small Models for Future Local Benchmarking

Once you start Ollama interactively on your workstation (`ollama serve` / Ollama Desktop tray app), you can benchmark these small open-weights candidates using synthetic prompts only:

| Candidate Model | Quantized Size (Approx.) | Android On-Device Feasibility (6–8 GB RAM) | Notes |
| :--- | :---: | :---: | :--- |
| `gemma3:1b` (LiteRT-LM INT4) | ~550–700 MB | **Recommended Primary** | Best footprint for mid-range Android devices; pair strictly with `financialEngine.ts` for all arithmetic. |
| `qwen2.5:1.5b` | ~1.0 GB | Good (8 GB+ RAM) | Strong structured JSON adherence for `validatePipResponse`. |
| `llama3.2:1b` | ~750 MB | Good (6 GB+ RAM) | Fast token throughput; needs strict JSON schema enforcement. |
| `gemma3:4b` | ~2.5–3.3 GB | Flagship devices only (12 GB+ RAM) | Higher quality prose, but heavy thermal/memory load on student phones. |

### How to Run Local Dev Ollama Mode Safely
1. Start Ollama Desktop on Windows and run `ollama pull gemma3:1b`.
2. Start PocketWise locally with `npm run dev`.
3. `src/ai/providers/ollamaProvider.ts` will detect `http://127.0.0.1:11434/api/tags` in dev mode only (`import.meta.env.DEV && !isNativePlatform()`). Production web and Android APK builds keep Ollama strictly disabled.
