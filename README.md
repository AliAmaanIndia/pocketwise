# PocketWise — Student Personal Finance Companion (v0)

PocketWise is a mobile-first, student-friendly personal finance web app built with **React**, **Vite**, **TypeScript**, and **Tailwind CSS** for the YIIC Week 2 entrepreneurship assignment. It helps students aged 16–22 track small daily cash and UPI purchases, stay within their monthly pocket-money budget, and protect their monthly savings goal.

## Features (Three-Screen Flow)

1. **Dashboard**
   - Shows **Monthly Budget**, **Total Spent**, **Remaining Balance**, and **Savings Goal** formatted in Indian Rupees (INR).
   - Displays color-coded progress bars for budget usage and savings goal status.
   - Loads visibly labeled **Demo Data** on first launch (`₹5,000` budget, `₹2,550` spent, `₹2,450` remaining, `₹1,000` savings goal; Food `₹1,100`, Travel `₹650`, Shopping `₹500`, Other `₹300`).
   - Lets you edit your monthly budget and savings goal in a modal with validation.
   - Includes a filterable **Expense History** right on the dashboard with delete confirmation.
2. **Add Expense**
   - Enter amount in INR (`₹`) with quick-add student chips (`+₹50`, `+₹100`, `+₹250`, `+₹500`).
   - Choose a category (`Food`, `Travel`, `Shopping`, `Other`), date, and optional note.
   - Validates positive amounts and required fields before saving.
   - Provides **Back** and **Cancel** actions so there are no dead ends, and shows a confirmation toast on return to the Dashboard.
3. **Spending Insights**
   - Displays total spending, budget used percentage, and remaining balance.
   - Renders an SVG donut chart and category breakdown bars.
   - Generates **calculation-driven saving tips** based strictly on your real expense numbers (top category share, savings goal buffer, small-purchase impact, and budget pace).

## Data Storage Notice (Version 0)

PocketWise v0 stores all budget settings and expenses locally in your browser's `localStorage` (`pocketwise_v0_state`). Data persists across page refreshes on the same browser and device, without requiring any login, bank connection, UPI access, or paid cloud database.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 6**
- **Tailwind CSS 4**
- **Lucide React** icons

## Local Setup & Running

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended) and `npm`

### Install & Run Development Server
```bash
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### Build for Production
```bash
npm run build
```
Preview the production build locally:
```bash
npm run preview
```

## Public Deployment (Free Static Hosting)

Because PocketWise v0 is a client-side React + Vite app with no backend or API keys, you can deploy it for free on any static host:

### Option 1: Vercel (Recommended)
1. Push this folder to a GitHub repository.
2. Go to [vercel.com](https://vercel.com), sign in with GitHub, and click **Add New → Project**.
3. Import your repository. Vercel auto-detects Vite (`npm run build`, output directory `dist`).
4. Click **Deploy** to get a live public HTTPS URL.

### Option 2: Netlify
1. Run `npm run build` locally (creates the `dist/` folder).
2. Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drag-and-drop the `dist/` folder — or connect your GitHub repo with build command `npm run build` and publish directory `dist`.

### Option 3: GitHub Pages
1. Push to GitHub and configure `base` in `vite.config.ts` to `'/<repo-name>/'`.
2. Deploy the `dist/` folder via GitHub Actions (`actions/deploy-pages`).
