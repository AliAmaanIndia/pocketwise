# PocketWise — Student Personal Finance Companion

PocketWise is a mobile-first personal finance web and Android app built with **React**, **Vite**, **TypeScript**, **Tailwind CSS**, **Supabase** (Auth + PostgreSQL with Row Level Security), and **Capacitor** for students aged 16–22.

## Features

- **Student Authentication (Supabase Auth):** Login, Signup with email verification, Forgot Password, Reset Password, persistent sessions, session auto-refresh, protected routes, Profile display name editing, and secure Logout.
- **Dashboard:** Monthly budget, total spent, remaining balance, savings goal, progress bars, category-filterable Expense History (add, edit, delete with confirmation), and optional one-time `localStorage` import with record preview and duplicate prevention.
- **Add Expense:** INR input with quick-add student chips (`+₹50`, `+₹100`, `+₹250`, `+₹500`), categories (`Food`, `Travel`, `Shopping`, `Other`), date, optional note, validation, and duplicate-submission protection.
- **Spending Insights:** Total spending, budget used percentage, SVG donut chart, category breakdown bars, and deterministic math-based saving tips.
- **Android APK (Capacitor 8):** Bundled offline-launchable React app inside an installable Android APK (`com.pocketwise.app`) with custom PocketWise icons, splash screen, native status bar, hardware back-button support, keyboard handling, and deep-link authentication (`com.pocketwise.app://auth/callback`).

## Environment Variables

Create a local `.env.local` file (excluded from Git via `.gitignore`; see `.env.example`):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

> **Security:** Only client-safe public configuration belongs in `VITE_*` variables. Never put Supabase `service_role` keys, database passwords, or private AI API keys in `.env.local`, frontend code, or APK assets.

## Local Web Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Android APK Build (Cloud via GitHub Actions — No Android Studio Needed)

PocketWise compiles `PocketWise.apk` automatically in the cloud using `.github/workflows/build-android.yml` (`Build PocketWise Android APK`).

### 1. Configure GitHub Repository Secrets
In your GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**, add:
- `VITE_SUPABASE_URL` — your Supabase project HTTPS URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — your Supabase public publishable key
- `ANDROID_KEYSTORE_BASE64` — Base64-encoded permanent Android release keystore
- `ANDROID_KEYSTORE_PASSWORD` — strong keystore password
- `ANDROID_KEY_ALIAS` — signing key alias (e.g. `pocketwise-release`)
- `ANDROID_KEY_PASSWORD` — strong key password

> **Permanent Signing Policy:** Release builds (`assembleRelease`) strictly require all four Android signing secrets and verify signatures with Android `apksigner`. Never commit `*.keystore`, `*.jks`, or passwords to Git, and keep an encrypted offline backup of your keystore and passwords so future versions can update seamlessly in place.

### 2. Configure Supabase Auth Redirect URLs
In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, keep your web URLs and add the Android deep-link callback:
- `com.pocketwise.app://auth/callback`
- `https://pocketwise-mu-five.vercel.app/login`
- `https://pocketwise-mu-five.vercel.app/reset-password`
- `http://localhost:5173/login`
- `http://localhost:5173/reset-password`

### 3. Build & Download `PocketWise.apk`
1. Push to `feature/android-apk` (or open **GitHub → Actions → Build PocketWise Android APK → Run workflow**).
2. Wait for the workflow to succeed.
3. Under **Artifacts**, download **`PocketWise-Android-APK`**, unzip it, and copy **`PocketWise.apk`** to your Android phone.
4. On Android, tap `PocketWise.apk` and enable **Install unknown apps** for your browser/file manager if prompted, then tap **Install**.

### Regenerating Icons or Syncing Capacitor Locally
```bash
npm run assets:android
npm run build
npm run cap:sync:android
```
