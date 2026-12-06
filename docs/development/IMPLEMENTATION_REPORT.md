# PocketWise `v1.2.0` — Implementation Report (Pip Intelligence Upgrade)

**Branch:** `feature/pip-intelligence` (merged cleanly into `feature/android-apk`)  
**Release Candidate:** `v1.2.0` (`versionCode 5`, `com.pocketwise.app`) — **Experimental AI Release Candidate**  
**Preserved Stable Baseline:** `v1.1.0` (`aff859a`, backed up on `backup/v1.1.0-play` and `feature/pocketwise-play`)  
**Production Branch (`main`):** Untouched (`2e1a1ed`)

---

## 1. What Was Built in `v1.2.0`

1. **Native Android On-Device LLM Runtime (`PipLocalLlmPlugin.kt` & Gradle Integration):**
   - Pinned Google's official `com.google.ai.edge.litertlm:litertlm-android:0.18.1` and `org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.10` in [android/build.gradle](file:///C:/Users/Amaan/.gemini/antigravity/scratch/pocketwise/android/build.gradle) and [android/app/build.gradle](file:///C:/Users/Amaan/.gemini/antigravity/scratch/pocketwise/android/app/build.gradle).
   - Registered [PipLocalLlmPlugin.kt](file:///C:/Users/Amaan/.gemini/antigravity/scratch/pocketwise/android/app/src/main/java/com/pocketwise/app/PipLocalLlmPlugin.kt) in [MainActivity.java](file:///C:/Users/Amaan/.gemini/antigravity/scratch/pocketwise/android/app/src/main/java/com/pocketwise/app/MainActivity.java) and added optional (`required="false"`) OpenCL GPU libraries in [AndroidManifest.xml](file:///C:/Users/Amaan/.gemini/antigravity/scratch/pocketwise/android/app/src/main/AndroidManifest.xml).
   - Implemented device RAM/storage/ABI compatibility checks, HTTPS-allowlisted resumable downloads into app-private `filesDir/pip_models/`, streaming SHA-256 verification, background-thread `Engine` & `Conversation` initialization (GPU with CPU fallback), live token streaming (`llmToken`/`llmComplete`/`llmError`), cancellation (`cancelProcess`), timeout watchdog, and `ComponentCallbacks2` low-memory unloading.
2. **AI Model Manager UI (`src/components/pip/ModelManagerCard.tsx` & `src/ai/modelCatalog.ts`):**
   - Integrated into both [ProfileScreen.tsx](file:///C:/Users/Amaan/.gemini/antigravity/scratch/pocketwise/src/screens/ProfileScreen.tsx) and an expandable drawer inside [AskPipScreen.tsx](file:///C:/Users/Amaan/.gemini/antigravity/scratch/pocketwise/src/screens/AskPipScreen.tsx).
   - Offers 3 ungated Apache 2.0 LiteRT-LM models (`Qwen 3.5 0.8B · 487 MB`, `Qwen 2.5 1.5B · 1.60 GB`, `Gemma 4 E2B IT · 2.59 GB`) with voluntary download approval, progress bar, pause/resume, cancel, load/unload, removal, and offline-ready status.
3. **Controlled Financial Tools (`src/ai/tools/financialTools.ts`):**
   - Implemented allowlisted, argument-validated tools: `getBudgetSummary`, `getSpendingSummary`, `getSavingsGoalSummary` (all consent-gated), `calculateAffordability`, `calculateSpendSaveAllocation`, `calculateSavingsPlan`, `compareBudgetScenarios`, and `calculateRemainingBudget`.
4. **Structured Multi-Turn Conversation Memory & Multilingual NLU (`src/ai/conversationMemory.ts`, `src/ai/conversationStore.ts`, `src/ai/providers/deterministicProvider.ts`):**
   - Remembers available funds, upcoming essentials, labels (`transport`, `auto`, etc.), purchase costs, savings targets, timeframes, income timing, and already-asked questions across turns.
   - Understands English, Hindi (including Devanagari digits), Hinglish, shorthand (`2k`, `1.5k`), and common spelling mistakes.
   - Multi-conversation thread management per authenticated user (New, Switch, Delete individual thread, Clear all; wiped on logout).
5. **Upgraded Conversational UI (`src/screens/AskPipScreen.tsx`):**
   - Added live token streaming display, stop generation, copy response, regenerate response, remembered-facts strip, visual proportional comparison bar inside the Spend vs. Save simulator, multi-option trade-off cards, conversation history drawer, and unmistakable badges distinguishing live on-device AI from Deterministic Fallback mode.
6. **53+ Synthetic AI Benchmark & Safety Tests (`src/ai/pipBenchmarks.test.ts`):**
   - Covers all 20 required categories with 100% deterministic calculator accuracy and 0 repeated questions.

---

## 2. Preserved Features & Exclusions
- Preserved PocketWise Play UI, Supabase Auth & RLS, Android scrolling/keyboard fixes, `com.pocketwise.app`, permanent release signing, and optional one-time `localStorage` import.
- Excluded PocketWorld, XP, streaks, quests, achievements, leaderboards, and collectibles.
