# PocketWise Play — Design System (`DESIGN.md`)

**Version:** `v1.1.0` (PocketWise Play)  
**Mode:** Light mode only (warm cream canvas, pastel bento surfaces, high-contrast forest ink)  
**Mascot:** Pip (friendly mint sprout companion)

---

## 1. Visual Direction & Principles

PocketWise Play transforms student personal finance into a calm, warm, tactile experience without turning real money management into manipulative gamification.

1. **Warm & Friendly, Never Cluttered:** Soft warm cream (`#FFF9F0`) canvas paired with crisp white cards (`#FFFFFF`) and pastel bento accents (`Mint`, `Lavender`, `Soft Yellow`, `Peach`, `Sky Blue`).
2. **Tactile Feedback:** Pill-shaped primary buttons feature a subtle bottom depth shadow (`0 4px 0 #216B3F`) that compresses on press using GPU-only `transform` transitions.
3. **Honest Financial Clarity:** Every monetary figure uses tabular numerals (`tabular-nums`), explicit labels ("Remaining Monthly Budget" rather than an unverified "Bank Balance"), and clear status indicators.
4. **Offline-Ready & Privacy-First:** All typography (`Fredoka`, `Varela Round`) and icons (`lucide-react`) are bundled locally in the build — zero external font or icon CDN calls at runtime.
5. **Android-First Ergonomics:** Every screen preserves native vertical scrolling (`overflow-x: clip`), safe-area insets, minimum `44px` tap targets, and keyboard-safe bottom navigation hiding.

---

## 2. Color Tokens

### Surfaces
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--color-play-canvas` | `#FFF9F0` | Primary application background |
| `--color-play-surface` | `#FFFFFF` | Primary cards, modals, bottom sheets, keypad keys |
| `--color-play-surface-low` | `#F6F0E7` | Subtle tinted sections, secondary containers |
| `--color-play-surface-container` | `#EEF2EB` | Chip backgrounds, hover fills |
| `--color-play-surface-high` | `#E7E2D9` | Progress bar tracks, skeletons |

### Brand & Accents (with Accessible Ink Pairs)
| Token | Background | Ink | Contrast Purpose |
| :--- | :--- | :--- | :--- |
| Primary Forest | `#367E50` (shadow `#216B3F`) | `#FFFFFF` | Primary CTAs, active nav, positive progress |
| Mint | `#B9EBC5` | `#07381E` | Amount entry card, positive budget state, Pip body |
| Lavender | `#DCD0FF` | `#1E1539` | Ask Pip / AI surfaces, Shopping category |
| Soft Yellow | `#FFD98E` | `#402D00` | Food category, gentle tips, highlights |
| Peach | `#FFB8A9` | `#350F08` | Warm alerts, Pip cheeks, caution accents |
| Sky Blue | `#A8C6EA` | `#11324F` | Travel category, savings goal badges |

### Text, Borders & Semantic Status
| Token | Hex | Usage |
| :--- | :--- | :--- |
| Primary Ink | `#263B30` | Headings, primary copy, financial totals |
| Secondary Ink | `#4D6357` | Subtitles, metadata, descriptions |
| Muted Outline | `#7F9688` | Placeholders, disabled icons |
| Soft Border | `#D0E8D8` / `#E3EBDF` | Card strokes, dividers |
| Error | `#BA1A1A` on `#FFDAD6` | Validation errors, over-budget danger state |
| Warning | `#755A1C` on `#FFF3D1` | Approaching budget limit, offline banner |

---

## 3. Typography

Fonts are installed via `@fontsource/fredoka` and `@fontsource/varela-round` and bundled directly into `dist/assets/`.

- **Display / Headings / Monetary Totals:** `Fredoka` (`500`, `600`, `700`), `font-variant-numeric: tabular-nums`
- **Body / Controls / Metadata:** `Varela Round` (`400`)

### Scale
| Role | Font | Size | Weight |
| :--- | :--- | :--- | :--- |
| Hero Financial Figure | Fredoka | `36px–44px` | `700` |
| Screen Title (`h1`) | Fredoka | `24px–28px` | `700` |
| Section Title (`h2`) | Fredoka | `18px–20px` | `600` |
| Card Heading (`h3`) | Fredoka | `16px` | `600` |
| Body Copy | Varela Round | `14px–16px` | `400` |
| Caption / Chip | Varela Round | `12px` | `400` |

---

## 4. Shape, Spacing & Elevation

- **Spacing Grid:** 4px base (`8px`, `12px`, `16px`, `20px`, `24px`)
- **Card Radius:** `24px` (`rounded-3xl`)
- **Input / Tile Radius:** `16px–20px` (`rounded-2xl`)
- **Primary Button / Chip Radius:** `9999px` (`rounded-full`)
- **Soft Card Shadow:** `0 6px 20px rgba(38, 59, 48, 0.06)`
- **Tactile Primary Press Shadow:** `0 4px 0 #216B3F` → active `translateY(2px)` + `0 2px 0 #216B3F`
- **Touch Targets:** Minimum `44×44px` on all interactive controls

---

## 5. Motion & Pip Character System

- Only `transform` and `opacity` properties are animated.
- `@media (prefers-reduced-motion: reduce)` disables floating, blinking, and bounce animations cleanly.
- **Pip Mascot (`src/components/pip/PipCharacter.tsx`)** renders an original lightweight vector character across **9 expressions**:
  `happy`, `thinking`, `curious`, `celebrating`, `listening`, `encouraging`, `waving`, `sleeping`, `explaining`.
- Sizes: `xs` (`40px`), `sm` (`64px`), `md` (`96px`), `lg` (`132px`).

---

## 6. Navigation & Core Components

- **5-Destination Primary Bottom Navigation (Mobile) & Top Bar (Desktop):**
  1. `Home` (`/dashboard`)
  2. `Activity` (`/activity`)
  3. **`Add`** (`/add-expense`) — central tactile forest-green primary action
  4. `Ask Pip` (`/ask-pip`)
  5. `Profile` (`/profile`)
- **Secondary In-App Destinations** (accessible from Home, Activity, and Profile, with Android Back support):
  - `Budgets` (`/budgets`)
  - `Savings Goals` (`/savings-goals`)
  - `Analytics` (`/insights`)
- **Reusable Primitives (`src/components/ui/PlayUI.tsx`):** `PlayButton`, `PlayCard`, `PlayProgressBar`, `PlayEmptyState`, `PlaySkeleton`.
