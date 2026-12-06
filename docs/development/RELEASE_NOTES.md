# PocketWise Play — Release Notes (`v1.1.0`)

**Version:** `v1.1.0`  
**Android `versionCode`:** `4` (upgrades cleanly over permanently signed `v1.0.2` / `versionCode 3`)  
**Application ID:** `com.pocketwise.app`

---

## What's New in PocketWise Play v1.1.0

### 1. PocketWise Play Visual Redesign
- Warm cream (`#FFF9F0`), pastel bento cards (`Mint`, `Lavender`, `Soft Yellow`, `Peach`, `Sky Blue`), forest-green (`#367E50`) tactile buttons, and locally bundled `Fredoka` + `Varela Round` typography (zero external font CDN requests).
- Updated Android adaptive launcher icon, splash screen, status bar, and navigation bar to match PocketWise Play.

### 2. Meet Pip — Your Financial Companion
- Original lightweight vector mascot with **9 interactive expressions** (`happy`, `thinking`, `curious`, `celebrating`, `listening`, `encouraging`, `waving`, `sleeping`, `explaining`) and reduced-motion support.
- New **Ask Pip** tab featuring:
  - 6 quick-start decision cards (`Can I afford it?`, `Spend or save?`, `Reach my savings goal`, `Understand my spending`, `Build a budget`, `Just talk`).
  - Interactive **Spend vs. Save Decision Simulator** slider with exact rupee conservation.
  - Draft plan saving and explicit-confirmation **Apply to My Account** for monthly budgets and savings goals.
  - Strict opt-in privacy controls (0 financial data shared by default) and 100% local execution.

### 3. Upgraded Core Money Workflows
- **5-Tab Mobile Navigation:** `Home`, `Activity`, central **`Add`**, `Ask Pip`, and `Profile`.
- **Quick Expense Entry:** Vibrant mint amount card, custom touch keypad, quick preset chips (`+₹50`, `+₹100`, `+₹250`, `+₹500`), one-tap category pills, and duplicate-save protection.
- **Transaction Activity:** Search, category filters, reporting month selector, and date-grouped history.
- **Budgets & Savings Goals:** Dedicated Monthly Budget manager and multi-goal Savings Goals screen with quick `+₹100` / `+₹500` progress tracking.
- **Spending Analytics:** Reporting month selector, month-over-month comparison, updated pastel donut chart, and real-data insights.

### 4. Preserved Security & Reliability
- 100% of existing Supabase Auth, Row Level Security (`401 / 42501` anonymous denial), Android deep links (`com.pocketwise.app://auth/callback`), Android scrolling fixes, one-time `localStorage` import with ownership confirmation, and permanent Android APK signing are preserved.
