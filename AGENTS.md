# TradeEase — Agent Guide

## Project Overview
- **What**: Mobile-first PWA for Nigerian traders (import calculator, invoice generator, debt ledger)
- **Stack**: React 18 + Vite 5, `vite-plugin-pwa`, `jspdf` + `jspdf-autotable`, `@fontsource-variable/plus-jakarta-sans`, LocalStorage persistence
- **No backend** — all data lives on-device via LocalStorage

## Commands
```bash
npm run dev       # Dev server (SW/PWA NOT active)
npm run build     # Production build → dist/
npm run preview   # Test PWA/SW behavior (required for offline testing)
npm run cap:sync  # Sync web assets to Capacitor native projects
npm run cap:ios   # Open Xcode
npm run cap:android  # Open Android Studio
```

## Key Quirks
- **PWA/Service Worker does NOT run in `dev` mode** — use `npm run preview` to test offline/install behavior
- **Hash-based routing** — routes are `#home`, `#converter`, `#invoice`, `#ledger` (not path-based)
- **Pages are lazy-loaded** in `App.jsx` — no router library, manual hash change handling
- **No test framework** — no tests exist; if adding tests, confirm with user first

## Architecture
```
src/
  App.jsx          # Hash router, lazy pages, Toast/Modal providers
  main.jsx         # Entry, registers SW via virtual:pwa-register
  pages/           # Home, Converter, Invoice, Ledger, WelcomeScreen
  components/      # BottomNav, Modal, Toast, NumericInput, Icons, Tooltip, BackButton
  utils/           # storage.js, pdf.js, currency.js, helpers.js (APP_URL),
                   # calculator.js (landed-cost maths + demo session), ledger.js (debt/overdue maths),
                   # packingList.js (reads supplier .xlsx into calculator products, lazy-loaded),
                   # theme.js (light/dark/system), install.js (PWA install prompt), motion.js (count-up, confetti)
  styles/          # main.css, components.css, animations.css
```

## LocalStorage Keys
| Key | Purpose |
|-----|---------|
| `tradeease_user` | User display name |
| `tradeease_dollar_rate` | Cached USD/NGN rate |
| `tradeease_sessions` | Import calculator sessions (imported items may have `cartonCount`; their "per carton" fields then hold whole-line totals) |
| `tradeease_business` | Business profile |
| `tradeease_invoices` | Generated invoices |
| `tradeease_invoice_counter` | Sequential numbering |
| `tradeease_debtors` | Debtor records (debt entries may have optional `dueDate` as `YYYY-MM-DD`) |
| `tradeease_theme` | `light` / `dark` as a raw string; absent = follow system. Also read in `index.html` before paint |
| `tradeease_install_dismissed` | Timestamp when the install card was dismissed (hidden for 14 days) |

## External API
- `https://open.er-api.com/v6/latest/USD` — live dollar rate (NetworkFirst caching, 24h max age)

## Conventions
- CSS-only styling (no CSS-in-JS or Tailwind)
- Font: `Plus Jakarta Sans`, self-hosted via Fontsource (precached for offline) — don't re-add Google Fonts
- Colours: only via tokens in `styles/main.css` (`--brand`, `--accent-*`, `--*-rgb` for tints). Every token must exist in the dark block AND both identical light blocks
- Debt colours: amber = owed, red = overdue only (see `utils/ledger.js`)
- Invite link: set `VITE_APP_URL` in `.env` (see `.env.example`). Empty = receipts/PDFs/WhatsApp say "Made with TradeEase" with no link. Never hardcode a domain
- Motion: entrance animations use fill-mode `backwards` (not `both`) so hover/press transforms keep working; use `.stagger` (container) or `.rise` + `--d` (item), `<AnimatedNaira>` for count-ups, `celebrate()` from `utils/motion.js` for confetti. Everything must stay usable under `prefers-reduced-motion`
- Keep local-first principle — no cloud sync, no backend dependencies
