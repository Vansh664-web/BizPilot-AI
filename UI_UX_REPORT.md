# BizPilot AI — UI/UX Premium Fintech Upgrade

**Date:** 2026-12-04  
**Scope:** Visual/experience layer only — routes, API calls, auth logic and business features unchanged.  
**Verified:** `npx tsc --noEmit` clean, `npm run build` succeeds, screenshots checked at 390 / 1024 / 1440 / 1920 px in dark and light themes.

---

## Design system

- **Brand gradient:** `#6366F1 → #8B5CF6 → #EC4899`, accent cyan `#22D3EE`.
- **Typography:** Inter Variable for body (`@fontsource-variable/inter`), Plus Jakarta Sans Variable for headings (`@fontsource-variable/plus-jakarta-sans`).
- **Tokens:** full dark/light palettes, success/warning/danger, chart palette, 8 px spacing grid, 12–20 px radii, three shadow levels + brand glow, glass/noise/gradient-border utilities.
- **Currency:** existing `inr()` formatter — Indian grouping (₹12,45,000).
- **Motion:** Framer Motion page/card transitions, 150–400 ms, `prefers-reduced-motion` respected globally.
- **A11y:** visible focus rings, skip-to-content link, aria labels on icon buttons, AA-contrast text in both themes.

## Files changed (this UI pass)

| File | Change |
|---|---|
| `client/index.html` | PWA manifest/icons, theme-color `#6366F1`, mobile meta |
| `client/package.json` | Added `framer-motion`, `@fontsource-variable/plus-jakarta-sans` |
| `package-lock.json` | Lockfile update from installs |
| `client/src/index.css` | Design tokens, glass/noise/glow utilities, scrollbars, selection, keyframes, reduced-motion rules |
| `client/src/main.tsx` | Plus Jakarta Sans import |
| `client/src/App.tsx` | Settings route converted to lazy import |
| `client/src/components/layout/app-shell.tsx` | Collapsible sidebar states, glass header, command search, responsive drawer, page transitions, breadcrumb groups, mobile padding |
| `client/src/components/ui/table.tsx` | Sticky, blurred table header |
| `client/src/components/voice/VoiceFloatingDock.tsx` | Collapsed by default, brand gradient styling, no longer covers content |
| `client/src/components/voice/VoiceWaveform.tsx` | Waveform uses theme brand tokens instead of fixed emerald |
| `client/src/hooks/use-theme.tsx` | Persisted dark/light, theme-transition class, dynamic theme-color |
| `client/src/hooks/use-sound.ts` | Sound preference hook, default off |
| `client/src/lib/sound-manager.ts` | Central SoundManager, default muted, localStorage volume, synthesized tones |
| `client/src/pages/auth/auth-shell.tsx` | Split-screen aurora layout, tagline, floating glass stat cards, trust footer |
| `client/src/pages/auth/auth-field.tsx` | **New** shared floating-label field with inline errors/hints |
| `client/src/pages/auth/login.tsx` | Redesigned form, validation shake, resend-confirmation, demo card gated to local dev |
| `client/src/pages/auth/signup.tsx` | Redesigned form, 4-bar password strength, confirm-match hint, email-confirmation state |
| `client/src/pages/dashboard.tsx` | Greeting header, KPI sparklines, gradient sales chart, category donut, restructured Top Products / AI Insights / alerts / recent grid |
| `client/src/pages/settings.tsx` | **Rewritten** appearance + sound preferences, grouped profile form, danger zone, graceful guest `/me` shape |
| `client/src/pages/inventory.tsx` | Client-side pagination (10/page) with range + prev/next, sticky header, skeleton/empty states |
| `client/src/pages/ai-assistant.tsx` | Empty-state hero, suggestion chips, typing indicator, markdown bubbles, copy-answer action, gradient avatar/send |
| `client/src/pages/clients.tsx` | Cards/table polish from this pass |
| `client/src/pages/reports.tsx` | Layout/chart readability polish from this pass |
| `client/public/manifest.webmanifest` | **New** PWA manifest, brand theme |
| `client/public/pwa-192x192.png` | **New** PWA icon |
| `client/public/pwa-512x512.png` | **New** PWA icon |
| `client/public/maskable-512x512.png` | **New** maskable icon |
| `client/public/apple-touch-icon.png` | **New** iOS icon |

> Server files listed by `git status` belong to the earlier security/audit pass, not this UI work. Nothing was pushed or deployed.

## Before / after by page

- **Login & signup:** flat centered card → split-screen aurora panel with floating glass KPI cards, exact tagline “Your Business. Your Data. Your AI Growth Partner.”, floating labels, inline errors, password strength, demo workspace gated to local dev.
- **Dashboard:** uniform cards → greeting with name/business/date, sparkline KPIs with receivables progress, gradient area chart, category donut, live AI Insights card with Copilot CTA, clearer alerts/recent layout.
- **Inventory:** plain table → KPI summary, search/category/stock filters, sticky header, status pills, skeletons, empty state, pagination footer.
- **AI Assistant:** plain chat → gradient hero empty state, suggestion chips, streaming-style typing dots, markdown answers, hover copy button, sticky composer.
- **Settings:** broken utility classes → grouped appearance/sound card with theme previews and volume, clean business profile form, danger zone.
- **Global shell:** static sidebar/header → collapsible grouped nav with active glow, glass sticky header (search ⌘K, date, notifications, sound, theme, business switcher, profile), mobile drawer, breadcrumb groups, page fade/slide transitions.
- **Voice dock:** permanent emerald overlay → collapsed brand-gradient pill, opens glass panel on demand.

## Replace the logo

1. Source mark: `client/public/favicon.svg`.
2. Regenerate PNGs at: `client/public/pwa-192x192.png`, `pwa-512x512.png`, `maskable-512x512.png`, `apple-touch-icon.png`.
3. In-app monogram “BP” lives in `client/src/components/brand.tsx`.

## Replace the sounds

No audio files ship with the app. Tones are synthesized in `client/src/lib/sound-manager.ts` (and surfaced through `client/src/hooks/use-sound.ts`). To use real files, replace the `render()` tone generation with `new Audio('/sounds/<name>.mp3')` playback and drop files into `client/public/sounds/`. Sound is **off by default** and the preference is stored in `localStorage`.

## Notes

- Charts keep semantic colors (green revenue, amber COGS/payables, red expenses) for financial readability; all surfaces, text, borders and brand elements use tokens.
- Build warns about the main chunk (>500 kB); route-level lazy loading keeps pages split, and Recharts lands in chart-specific chunks.
- Lighthouse was not run in this environment; layout was validated with headless Chromium screenshots at 390–1920 px.
