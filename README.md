# TradeEase

> **Mobile-first PWA for Nigerian traders** — calculate import landed costs, generate professional invoices, and track debts (Oni Gbese), all on-device with no backend.

---

## What Is TradeEase?

TradeEase is a free, open-source business toolkit designed for small-scale Nigerian importers and traders. Everything runs in the browser and data stays on your device — no sign-up, no monthly fee, no internet required after the first visit.

### The Three Tools

| Tool | Problem It Solves |
|------|------------------|
| **Import Calculator** | "How much did this shipment actually cost me per piece, including freight and clearing?" |
| **Invoice Generator** | "I need a professional receipt for my customer right now." |
| **Oni Gbese Ledger** | "Who owes me money, how much in total, and what's the payment history?" |

---

## Features

### Import Calculator
- Multi-step workflow: set container constants → add products → review breakdown
- Upload a supplier packing list (`.xlsx`) to add every product at once, priced by markup
- Splits freight and clearing costs proportionally by CBM across products
- Calculates: cost per carton, cost per piece, suggested selling price
- Save/load past sessions; export full shipment summary as PDF

### Invoice Generator
- Business profile setup with name, address, and logo
- Up to 20 line items per invoice with auto-calculated subtotals
- Discount, payment type (Cash/Transfer/POS)
- Two PDF formats: POS-style receipt and detailed invoice
- Sequential invoice numbering (`INV-0001`, `INV-0002`, …)
- Invoice history with delete

### Debt Ledger (Oni Gbese)
- Track debtors with outstanding balances and progress bars
- Record new debts and payments per debtor
- Full timeline sorted by event sequence with compact expandable view
- WhatsApp-ready plain-text statement export per debtor

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18 + Vite 5 |
| **PWA** | `vite-plugin-pwa` + Workbox |
| **PDF** | `jspdf` + `jspdf-autotable` |
| **Persistence** | Browser LocalStorage (local-first, zero backend) |
| **Typography** | Plus Jakarta Sans (UI + headings) |
| **Native Shell** | Capacitor (`com.tradeease.app`) |

---

## Getting Started

### Prerequisites
- Node.js 18+
- npm 9+

### Install

```bash
git clone <repo-url>
cd TradeEase
npm install
```

### Development Server

```bash
npm run dev
```

Starts Vite dev server (hot reload). **Note:** Service Worker and PWA features are **not active** in dev mode.

### Production Build & Preview

```bash
npm run build     # builds to dist/
npm run preview   # serves dist/ locally with PWA active
```

Always use `npm run preview` when testing offline behaviour, install prompts, or Service Worker updates.

---

## Project Structure

```
TradeEase/
├── public/
│   └── assets/icons/          # PWA icons (192px, 512px, SVG sources)
├── src/
│   ├── App.jsx                # Hash router, lazy page loading, providers
│   ├── main.jsx               # Entry point, registers Service Worker
│   ├── components/
│   │   ├── BackButton.jsx     # Navigation back control
│   │   ├── BottomNav.jsx      # Tab bar (Home, Converter, Invoice, Ledger)
│   │   ├── Icons.jsx          # SVG icon set
│   │   ├── Modal.jsx          # Reusable modal + ModalProvider
│   │   ├── NumericInput.jsx   # Formatted number input with comma display
│   │   ├── Toast.jsx          # Toast notification + ToastProvider
│   │   └── Tooltip.jsx        # Hover/active tooltip
│   ├── pages/
│   │   ├── Home.jsx           # Dashboard — rate banner, stats, recent activity
│   │   ├── Converter.jsx      # Import calculator (multi-step)
│   │   ├── Invoice.jsx        # Invoice generator
│   │   ├── Ledger.jsx         # Debt ledger (Oni Gbese)
│   │   └── WelcomeScreen.jsx  # Onboarding — capture user name
│   ├── styles/
│   │   ├── main.css           # CSS variables, reset, layout, typography
│   │   ├── components.css     # Card, form, button, table, badge styles
│   │   └── animations.css     # Fade, slide, spin keyframes
│   └── utils/
│       ├── storage.js         # LocalStorage CRUD (7 keys)
│       ├── helpers.js         # Formatters: naira, USD, date, ID generation
│       ├── currency.js        # USD/NGN rate fetch with offline fallback
│       └── pdf.js             # PDF document builders (session + invoice)
├── index.html                 # Vite entry HTML
├── vite.config.js             # Vite + PWA plugin configuration
├── capacitor.config.json      # Capacitor native build config
└── package.json
```

---

## Architecture & Key Quirks

### Hash-Based Routing
There is no router library. Routes are driven by `window.location.hash`:
- `#home` — Dashboard
- `#converter` — Import calculator
- `#invoice` — Invoice generator
- `#ledger` — Debt ledger

Pages are **lazy-loaded** via `React.lazy()` + `Suspense` in `App.jsx`.

### PWA / Service Worker
- Registered in `main.jsx` via `virtual:pwa-register`
- **Not active** in `npm run dev` — use `npm run preview`
- Workbox precaches all JS, CSS, HTML, and font assets
- USD rate API (`open.er-api.com`) uses a `NetworkFirst` runtime cache with 24-hour expiry
- Auto-update on new deploy (`registerType: 'autoUpdate'`)

### Styling
- Plain CSS (3 files) — no CSS-in-JS or Tailwind
- CSS custom properties for the dark theme:
  - Background: `#0a0f1d` (primary), `#141a2e` (surface), `#1e2642` (surface-2)
  - Accent: `#00d394` (green), `#f59e0b` (amber), `#ef4444` (red), `#3b82f6` (blue)
  - Text: `#ffffff` (primary), `#94a3b8` (secondary), `#64748b` (dim)

### Data Persistence
All 7 LocalStorage keys use the `tradeease_` prefix:

| Key | Purpose |
|-----|---------|
| `tradeease_user` | User display name |
| `tradeease_dollar_rate` | Cached USD/NGN exchange rate (with date) |
| `tradeease_sessions` | Import calculator sessions (array) |
| `tradeease_business` | Business profile for invoices |
| `tradeease_invoices` | All generated invoices (array) |
| `tradeease_invoice_counter` | Auto-incrementing invoice number |
| `tradeease_debtors` | Debtor records with payment history |

### External API
- `https://open.er-api.com/v6/latest/USD` — live USD/NGN rate
- Falls back to cached rate when offline or on fetch failure
- User can also enter the rate manually in the calculator

---

## Scripts

| Command | Description |
|---------|------------|
| `npm run dev` | Start Vite dev server (no PWA) |
| `npm run build` | Production build → `dist/` |
| `npm run preview` | Serve production build locally (PWA active) |
| `npm run cap:sync` | Sync web build to Capacitor native projects |
| `npm run cap:ios` | Open iOS project in Xcode |
| `npm run cap:android` | Open Android project in Android Studio |

---

## Deployment

TradeEase is a static app — deploy the `dist/` folder to any static host.

### Recommended Hosts
- **Netlify** — drag `dist/` or connect GitHub repo
- **Vercel** — `vercel --prod` or auto-deploy from GitHub
- **Cloudflare Pages** — connect repo, build command: `npm run build`, output: `dist/`
- **GitHub Pages** — use a deploy workflow with output set to `dist/`

---

## Native Mobile Build (Capacitor)

Package as a native Android or iOS app:

```bash
npm run cap:sync      # sync web build to native projects
npm run cap:android   # opens Android Studio
npm run cap:ios       # opens Xcode
```

Requires Android Studio / Xcode to be installed on your machine.

---

## Known Limitations

- **No cloud sync** — data is local only; clearing browser storage will erase it
- **No multi-device** — each device maintains its own independent data
- **Live rate requires internet** — falls back to cached or manual entry when offline
- **No test suite** — the project currently has no tests
- **PDF rendering** depends on browser font support (tested on Chrome / Edge)

---

## Contributing

Contributions are welcome. Please keep the **local-first, no-backend** principle intact.

1. Fork the repo
2. Create a branch: `git checkout -b feat/your-feature`
3. Commit: `git commit -m "feat: describe your change"`
4. Push and open a Pull Request

---

## License

MIT — free to use, fork, and build on.
