# Spendwise agent handoff

This repository is being redesigned around a mobile-first monthly money cockpit. Before making product or UI changes, read:

- [Product redesign plan](docs/PRODUCT_REDESIGN_PLAN.md) — current product direction, information architecture, UX, AI guardrails, roadmap, and release gates.
- [UI style guide](docs/STYLE_GUIDE.md) — current visual direction, tokens, shared components, and consistency rules. Treat this as the design source of truth and update it when shared decisions change.
- [Planning history](docs/PLAN_HISTORY.md) — dated decisions and changes to the plan.
- [Implementation and reliability plan](IMPLEMENTATION_PLAN.md) — existing technical audit and financial-correctness work.

## Working rules

- Planning comes before broad implementation changes.
- Preserve user financial data and existing backup compatibility.
- Keep one canonical management location for each financial record type.
- Treat Home and Payments as consumers of the same obligation data.
- Non-negotiable UI requirement: use the shared `SlidingTabs` component for switchers and tab-like selectors. It must animate the active background between items, keep selected/unselected text legible in both themes, and respect reduced-motion preferences. The bottom navigation must use the same `SlidingIndicator` primitive and motion so tab selection feels consistent. Do not replace this with static active backgrounds or one-off per-page implementations.
- Keep animated indicators mounted while their selected value changes. Async refreshes must not replace the switcher with a loading screen; retain the current view with a clear updating state until fresh data arrives so the indicator can visibly slide.
- After UI changes, inspect every affected light/dark state and check the actual selected-state foreground against the indicator surface; semantic dark text tokens can become too light on a white selected pill unless the inverse tone is used.
- Mobile shell behavior: keep the viewport at scale 1 to avoid accidental page zoom; keep form controls at 16px or larger to prevent iOS focus zoom. Suppress touch-only focus chrome, but preserve a clear keyboard `:focus-visible` indicator.
- When the user reports theme/color inconsistency, audit shared color definitions and every affected route/state; do not stop after fixing one screenshot. Verify all main routes in light and dark at mobile and desktop widths, and report exact coverage and blockers.
- Design finance flows around the user's actual tracking habits: overdue payment entry must preserve the original due date and actual paid date, and must let the user record a payment without adjusting an account balance already reconciled to reality. Keep manual daily expense logging optional.
- The Payments “Review all” overdue queue is a guided per-item review, not a bulk payment shortcut. Keep each item's due date, actual paid date, and account/balance choice independent. Skipping must leave the obligation untouched; never infer that a selected overdue item was paid.
- Monthly savings allocations reduce safe-to-spend and must be clearly explained; creating or changing a goal must never transfer money automatically.
- Payment planning has three saved modes: minimum recorded card dues, full card statement dues, and minimums plus a user-entered extra payoff budget. Loan installments and essential bills remain required in every mode. Never call the card forecast “minimums covered” when a due card has no entered minimum; show the missing card and the full-due fallback. Priority payoff follows the user's HIGH/MEDIUM/LOW setting, then known interest rate, then lower remaining balance. It is a forecast only and never records a payment.
- For AI features, encrypt provider secrets at rest and keep them server-side; never include them in backups or send a key to a provider other than its owner-selected provider. Chat has read-only financial context. Persist conversations only in per-user records with recent history, explicit deletion, and no financial-backup export. Require explicit confirmation before any future financial mutation.
- Keep Ask Spendwise snapshots explicit and complete across current and next month: card minimum versus full dues, missing-minimum status, debt/receivable schedules, income forecast, savings goals, payment status/history, and recorded activity. Never collapse an unknown minimum into zero or say it does not exist; keep overdue carry-in separate from the selected month totals.
- Everyday expense logging is optional. Manual expense creation, editing, and deletion must update linked account balance or card usage in the same database transaction; honor “already reflected” to avoid double counting. Card purchases update used limit and manual expected use, not issued statement due. Keep expense category and payment method in backup/restore.
- Add a dated entry to `docs/PLAN_HISTORY.md` when the product direction or major architecture decision changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
