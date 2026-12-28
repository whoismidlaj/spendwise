# Spendwise Planning History

## 2026-12-20 — Product redesign plan created

- Reframed Spendwise as a mobile-first monthly money cockpit.
- Made Home, Payments, Accounts, and Income & savings the core information architecture.
- Defined safe-to-spend, obligation occurrences, overdue handling, late data entry, debt clarity, and savings planning as the primary product model.
- Added an “Ask Spendwise” AI plan using a server-side provider adapter, with Google AI Studio/Gemini as an initial provider option.
- Established privacy, confirmation, and non-mutating AI guardrails.
- Added a phased delivery roadmap and release gates.

See [PRODUCT_REDESIGN_PLAN.md](./PRODUCT_REDESIGN_PLAN.md) for the current plan.
See [STYLE_GUIDE.md](./STYLE_GUIDE.md) for current visual rules, components, and known gaps.

## 2026-12-20 — UI style guide established

- Added a dedicated style guide describing the current visual direction, color values in code, typography, sizing, buttons, tabs, dock, surfaces, motion, accessibility, and shared component ownership.
- Marked conflicting/incomplete theme values as gaps to resolve instead of treating them as settled standards.
- Linked the guide from the agent handoff and product redesign plan so future work has one visual reference.

## 2026-12-20 — Visual consistency audit and handoff updated

- Recorded the UI work that exists and separated it from incomplete visual work.
- Documented observed theme and sizing inconsistencies, including low-contrast month selector text and the missing bottom-dock active-indicator transition rule.
- Added a semantic-token consolidation plan, shared-control requirements, navigation specifications, route/theme screenshot matrix, contrast/sizing gates, and a staged component modularization approach.
- Next: consolidate tokens and finish the navigation pill before reviewing every route in both themes.

## 2026-12-20 — Mobile dock sizing clarified

- Updated the visual specification: on phones, the dock should occupy nearly the full viewport width with even four-way spacing and complete labels; it must not shrink to a small content-width capsule.
- Wider screens retain a centered pill with a comfortable maximum width.
- First implementation task is now explicitly the mobile dock width, spacing, and sliding active indicator, followed by theme-token consolidation and route-by-route visual review.

## 2026-12-20 — Product decisions confirmed

- Kept four primary destinations: Home, Payments, Accounts, and Income; AI is a prominent action, not a permanent bottom-navigation destination.
- Chose flexible expense tracking: planned obligations are explicit, while everyday spending may be captured through detailed expenses or account reconciliation when the user is busy.
- Added multiple editable savings goals rather than a single savings target.
- Chose user-configured AI providers with bring-your-own-key support, starting with Google AI Studio/Gemini through a provider adapter.

## 2026-12-20 — First monthly cockpit slice implemented

- Home now leads with “Safe to spend,” separates available balance from expected income and required commitments, and explains that daily expenses may be managed through account balances.
- Payments now supports month navigation and All, Overdue, Due soon, and Paid filters.
- Existing obligation, pay, undo, and backup behavior was preserved.
- Verification: 41 automated tests passed, 1 existing test skipped, and TypeScript passed.

## 2026-12-20 — Flexible tracking and savings goals added

- Added a first-class savings-goal model, migration, API, and Income screen with multiple editable/deletable goals.
- Kept account reconciliation as the light-tracking path for users who do not record every daily expense.
- Updated the visual foundation toward an iOS-friendly system font stack, softer surfaces, calmer semantic colors, and larger touch-safe controls.
- Verification: TypeScript passed, `git diff --check` passed, and the existing financial suite remained at 41 passed / 1 skipped.

## 2026-12-20 — Semantic theme and dashboard consistency pass

- Centralized light/dark semantic variables for surfaces, borders, text, accents, and status colors, and connected Tailwind shared colors to those variables.
- Removed broad dark utility overrides that caused unrelated UI elements to inherit unintended colors.
- Standardized shared tabs and payment filters around semantic surfaces and a sliding active indicator.
- Extracted dashboard hero and quick-access sections into focused feature components and aligned their status colors with semantic roles.
- Remaining work: route-by-route visual review in both themes, prioritizing pickers, drawer, settings, account forms, and phone dock overlap. This pass does not claim screenshot verification.

## 2026-12-20 — Shared animated tabs requirement implemented

- Added `SlidingTabs` as the reusable switcher/tab component, including keyboard navigation, optional count/detail labels, surface and inverse contrast tones, and the same moving indicator across tab groups.
- Payment filters now use the shared component. The bottom navigation reuses its `SlidingIndicator` primitive and motion.
- Fixed selected-label contrast on the white month-selector pill in the dark dashboard hero with the explicit inverse tone.
- Added a persistent UI requirement to `AGENTS.md`: do not implement static or one-off tab backgrounds; maintain consistent animated selection and reduced-motion support.

## 2026-12-20 — App-wide theme contrast audit follow-up

- Replaced Tailwind semantic color values with RGB-channel tokens so opacity utilities on fills, borders, and focus rings resolve correctly in both themes.
- Removed the dark-only near-black body override that bypassed the graphite canvas token.
- Audited shared buttons, dashboard actions/notices/rows, account cards, forms, date/time pickers, settings, auth, and the bottom dock. Primary and destructive actions now use theme-aware foreground colors; status tints use semantic colors with matching contrast.
- Verification: all 42 route accessibility/overflow checks passed across ten screens in light and dark modes at 320px phone and desktop widths, including sheet focus handling. The mobile recurring-payment add/pay/undo and lender-schedule flows passed after the sheet portal fix.

## 2026-12-20 — Pill rounding unified

- Changed the bottom dock and its sliding active indicator to fully rounded pills at mobile and desktop widths.
- Applied the same pill shape to account-section and payment-filter switchers so they match the month switcher.

## 2026-12-20 — Recurring and loan filters share animated switcher

- Replaced the separate Active / Paused / Archived and Active / Completed button groups with `SlidingTabs`.
- Removed the dock's separate transition rule so its indicator uses the exact same shared easing and duration as all switchers.
- Switched the dashboard month selector from the compatibility wrapper to direct `SlidingTabs` usage, making every app switcher explicitly use the canonical component.

## 2026-12-20 — Month and dock indicator motion verified

- Preserved the current dashboard while the selected month plan refreshes and added an “Updating…” status, preventing the month switcher from unmounting before its indicator can slide.
- Added a phone browser regression check proving the month and dock indicators keep their DOM nodes and change transform with the shared transition.
- Verification: the targeted 320px phone browser check passed; TypeScript passed.

## 2026-12-20 — Roadmap status reconciled with implementation

- Updated the product plan and style guide to mark shared semantic themes, reusable sliding switchers, dock motion, and the 42-check route audit as implemented.
- Replaced stale “build the dock/tokens” next steps with the outstanding screenshot review at 375, 393, and 430 CSS px and installed iPhone PWA states, in both themes.
- Next after visual review: deliver the planned Ask Spendwise AI experience with user-selected provider and bring-your-own-key support, then continue route modularization and release gates.

## 2026-12-20 — User-flow audit and late-payment catch-up improvement

- Audited the real Home, Payments, Accounts, and Income journeys against the user's day-to-day needs. Recorded that the broader UX simplification is still in progress, including guided monthly planning and a clearer debt overview.
- Payments now labels overdue actions as recording a missed payment, separates the original due date from the actual payment date, and offers “I already updated my account balance” to avoid deducting the same payment twice.
- Added server support across recurring payments, card bills, and debt installments to record payment history without changing a reconciled account balance; the actual payment date is retained for recurring occurrences too.
- Loans & debt now surfaces total principal, monthly EMI commitments, scheduled future repayments and known schedule interest, with the next installment date and amount on each loan row.
- Next: simplify and validate the monthly planning and debt-understanding journeys, then complete the iPhone screenshot matrix.

## 2026-12-20 — Monthly savings allocations added to the plan

- Savings goals now have an editable monthly contribution with a database migration and API validation capped at the remaining goal amount.
- The monthly forecast subtracts active goal allocations from safe-to-spend, capped when a goal is nearly complete.
- Home now explains the arithmetic in a breakdown sheet, including starting balance, income, required payments, savings allocations, safety buffer, optional commitments excluded from the estimate, and the projected low balance.
- Savings allocations are planning only; the app does not move money. The guided first-use monthly setup and user-data validation remain next.
- Verification: Prisma client generation, TypeScript check, and `git diff --check` passed.

## 2026-12-20 — Monthly plan actions prioritized

- Replaced separate Home warnings with one ordered attention list for overdue payments, projected buffer shortfall, payments due within seven days, and unconfirmed past income.
- Dashboard payment actions now open Payments with the matching status filter selected.
- Extracted the savings-goal editor, progress summary, and goal rows into focused components while adding monthly contribution planning.
- Follow-up: the guided first-use setup is recorded in the next entry; forecast validation remains open.

## 2026-12-20 — First-use monthly setup guide

- Added a small Home setup guide for a starting account balance and expected monthly income; it disappears once both exist.
- Kept bills, EMIs, and savings goals as optional setup steps so a user is not blocked from using the plan when those do not apply.
- Next: validate forecast numbers and simplify resolving uncertain income and required payments.

## 2026-12-20 — Income confirmation and payment labels clarified

- Past income now opens a review sheet for actual amount, receipt date, and deposit account. A balance-already-updated option prevents duplicate credits; skipping a payday stays separate.
- Date selection supports a latest allowed date, and income receipts cannot be dated in the future from this flow.
- Renamed the Payments status filter to “Upcoming” because it includes all unpaid occurrences in the selected month; Home keeps “due soon” for the seven-day window.
- Next: validate the monthly forecast against realistic cases and clarify remaining required-payment actions.

## 2026-12-20 — Monthly forecast scenarios validated

- Added integration coverage for planned savings in safe-to-spend and the cap when a goal is nearly complete; also checked the next-month forecast uses the remaining capped allocation.
- Validation covered required versus optional payments, late/unconfirmed income, received income, buffer, paid obligations, and month rollover through the existing liability/obligation integration suites.
- Found and fixed a Home attention gap: a negative safe-to-spend caused by savings allocations could go unnoticed when projected liquid balance stayed above the buffer. It now creates a “Your plan needs more money” action.
- Verification: 9 unit tests and 18 targeted integration tests passed; TypeScript and `git diff --check` passed.
- Follow-up: debt progress is recorded in the next entry. Visual review with the user's actual data on iPhone widths remains open.


## 2026-12-20 — Debt progress added to Home

- Added a Home debt snapshot for principal outstanding, monthly scheduled debt payments, principal reduced in the selected month, and future interest where a schedule exists.
- The summary uses shared loan calculations and separates active borrowed debt from receivables and completed debts; tapping through opens full loan details.
- Verification: debt aggregation unit coverage and Plan API integration assertions pass alongside the monthly-planning suites.
- Next: review the running app against the user's actual data and continue the iPhone visual matrix.

## 2026-12-20 — iPhone-width visual review

- Captured the first-use Home screen at 375, 393, and 430 CSS px in light and dark themes using a temporary empty account; no account data was read or changed.
- Confirmed the month selector, safe-to-spend figures, setup guide, empty states, and floating pill dock remain legible and fit at these widths. The automated route audit covers 320px and desktop; the two sizes complement that coverage.
- This is browser emulation only. An installed iPhone PWA pass for real safe areas, keyboard, background/return, sheets, and drawer is still open; populated account-specific forecast screenshots are also open.
- The first phone motion test in the latest browser run timed out during sign-in, while its desktop counterpart and the other 25 checks passed. The test server/browser auth harness needs a clean rerun before claiming the phone animation check is green.
- A clean phone rerun exposed a literal-glob URL assertion in the sign-in helper; switching to a route regex fixed it, and the 320px phone month/dock indicator test now passes.
- Follow-up: Ask Spendwise's first provider/chat slice is recorded in the next entry.

## 2026-12-20 — Ask Spendwise first provider slice

- Added user-managed Gemini and OpenAI provider settings with editable model IDs, encrypted key storage (AES-256-GCM), and server-only provider requests. Added `AI_KEY_ENCRYPTION_SECRET` with a documented stable-secret requirement and `NEXTAUTH_SECRET` fallback.
- Added a read-only chat endpoint that sends a limited current-month snapshot and recent in-session messages only to the selected provider. Messages are not persisted, provider keys are not exported in backups, and the model cannot mutate financial records.
- Added the mobile chat screen, prompt suggestions, provider setup/remove flow, privacy copy, and a Home entry point. The floating dock does not falsely select Plan on chat/settings routes.
- Verification so far: Prisma migration applied locally; TypeScript passed; 11 unit tests and 18 planning/liability integration tests passed; temporary-account browser smoke confirmed provider selection, encrypted key round-trip/redaction, delete, and missing-key response. Real provider API calls require a user-owned key and remain unverified.
- Browser matrix: 58 of 60 checks passed, including phone/desktop navigation, sliding indicators, theme contrast/accessibility and finance flows. The two failures were test-harness issues: a removed `path` import and a URL glob used as a literal. Restored the import and changed the login assertion to a route regex; the phone motion check and restore flow then passed on their targeted reruns.
- Added `/ask` and `/settings/ai` to the 320px/desktop light/dark accessibility/overflow audit. Both new chat setup flows passed on phone and desktop, including provider switching, missing-key behavior, key redaction, and removal via a temporary account.
- Follow-up verification: the complete 72-case Playwright suite passed on 2026-12-20. It covered phone and desktop navigation, shared sliding indicators, payment and lender-schedule flows, backup restore, Ask Spendwise setup, all twelve route/section destinations for overflow and light/dark accessibility, sheet keyboard behavior, and icon names.
- Settings modularization completed for this pass: AI provider entry, profile/password forms, backup/restore, and destructive data clearing now live in `components/settings/`; the route owns profile/password requests and passes refresh callbacks to data sections. TypeScript and whitespace checks pass; a focused phone run passed backup restore plus all four Settings/AI-settings light/dark accessibility and overflow checks.
- Remaining verification needs the user's real environment: a user-owned Gemini/OpenAI key for live provider calls, populated financial data for forecast review, and an installed iPhone 17 PWA for safe areas, keyboard, drawer/sheets, and resume behavior.
- Next implementation: extract the Loans & debt form/detail/list composition into focused feature components. Preserve API and interaction behavior; then capture populated-data visual states and complete release gates.

## 2026-12-20 — Loans & debt component split

- Split the feature into `components/accounts/loans/LoanForm.tsx`, `LoanDetail.tsx`, `LoanCard.tsx`, and shared debt types/helpers. `components/accounts/LoansPanel.tsx` now owns loading, filtering, aggregate totals, and coordinating sheets.
- Preserved the generated/lender schedule, catch-up, payment, undo, delete, and summary behaviors.
- Verification: TypeScript, `git diff --check`, and all 11 unit tests passed. The lender-schedule payment flow passed in phone and desktop browser projects (2/2).
- Next: review a populated monthly plan, inspect the installed iPhone 17 PWA, and make live AI provider calls when the user-owned key is available; then close remaining release gates.

## 2026-12-20 — Populated monthly-plan browser review

- Built two disposable sample accounts with balances, expected salary, recurring required and optional payments, savings goals, and a loan. Captured the 393px Home view in light and dark; deleted each sample account after capture. No user financial record was changed.
- Found that older overdue rows filled the “Coming up” list, hiding upcoming income and dues. Found that optional payments appeared as ₹0 because their reserved amount was used as their displayed amount. Extracted `DashboardUpcoming` to show upcoming items and their actual amounts, with clear labels for optional and minimum-only reservations. Overdue items remain in the attention action and Payments.
- Found a positive “Safe to spend” label when the dated forecast dropped below the safety buffer before income arrived. The hero now calls this a monthly plan remainder and explains the payment-timing gap; the calculation sheet uses the same label.
- Re-reviewed the populated Home screen at 393px in both themes after the upcoming-list fix. The optional ₹499 payment and salary appeared with readable labels and amounts. TypeScript and whitespace checks passed after the changes.
- Remaining: compare the forecast with the user's actual records, test the installed iPhone 17 PWA, and verify live AI responses using a user-owned provider key. Browser emulation cannot establish physical-device behavior.

## 2026-12-20 — Browser permission error investigation

- A locally running development server logged repeated browser exceptions reading `correspondingUseElement` and `nodeType` while sign-in and dashboard HTTP requests still completed. These property names occur in React's event-target handling, and the same Firefox error is documented for Bitwarden's injected inline autofill elements. This points to a browser extension interaction; the user's browser and extension state have not yet been confirmed.
- No app-wide event interception was added because it could disrupt legitimate controls. Reproduce in a clean browser profile or with the password manager's inline autofill menu disabled before changing application behavior.

## 2026-12-20 — Dokploy build lockfile repair

- The Docker build failed at `pnpm install --frozen-lockfile` because `pnpm-lock.yaml` still listed dependency specs from before the package updates. Regenerated it with pnpm 9, matching the Dockerfile.
- Verification: pnpm 9 frozen lockfile installation passed, and a complete local container image build passed through Prisma generation, the production Next.js compile, TypeScript, and runtime image assembly.

## 2026-12-20 — Installed iPhone dock spacing

- The user's PWA screenshot showed roughly a full safe-area inset plus an extra 12px below the pill dock. The standalone phone rule now places the dock within that safe-area band, closer to the home indicator, and reduces the matching content scroll padding.
- The floating pill width and shape are unchanged. Chromium accepts the CSS math expressions; the final position still needs confirmation on the user's installed iPhone PWA because local browser emulation does not expose the physical safe-area inset.

## 2026-12-20 — Money owed editing and repayment recovery

- Income's “Money owed to me” section now has add/edit forms, active and fully received tabs, dated partial receipts, repayment history, undo, and deletion after repayments are undone. The section lives in `components/income/MoneyOwedPanel.tsx`.
- Editing the original total recalculates the remaining amount while preserving recorded repayments. The API rejects totals below the amount already received and rejects deletion while repayment history exists, protecting linked account balances and history.
- Focused browser flows passed on 320px phone and desktop widths: add, edit, partial and complete receipt, invalid edit rejection, completed-record access, undo, and delete. The Income screen's light/dark accessibility and overflow checks passed on phone and desktop (4/4). TypeScript and whitespace checks passed.

## 2026-12-20 — Ask Spendwise chat experience and history

- Reworked Ask Spendwise into a focused mobile chat layout with a pinned composer, scrolling conversation, safe-area spacing, prompt suggestions, and no bottom dock on the chat route. Added a chat shortcut to the global top bar.
- Added per-user saved conversations and message history, recent-chat switching, new chat, and conversation deletion. Chat content remains outside financial backup exports. The AI stays read-only and continues to use the configured provider.
- Formatted common answer Markdown (bold text and bullets) safely in the chat bubbles.
- Updated the agent handoff, migration notes, product plan, and UI style guide so future agents preserve the chat behavior and layout.
- Verification: Prisma client generation and local migration deployment succeeded; TypeScript, whitespace checks, and focused Ask Spendwise phone/desktop browser checks passed. Physical iPhone keyboard and safe-area behavior still needs confirmation in the installed PWA.

## 2026-12-20 — Ask Spendwise pinned composer and chat history sheet

- Bounded the Ask screen to the app viewport and made the message list its only scrolling region. The composer now stays fixed at the bottom with minimal bottom spacing and adds scroll clearance based on its live height, including multiline input.
- Replaced the floating recent-chat popover with a mobile sheet showing saved conversation titles, recency, current-chat state, and per-chat deletion. Common answer Markdown headings, bold, italics, and bullet lists now render as readable text.
- Verification: TypeScript and whitespace checks passed. Phone and desktop browser checks confirmed the composer stays within 12px of the viewport bottom and the history sheet opens (2/2). Installed iPhone keyboard behavior still needs device confirmation.

## 2026-12-20 — Ask Spendwise snapshot and answer clarity

- Expanded the provider snapshot to include both current and next-month income forecasts; paid and unpaid commitment occurrences with minimum/full reserve rules; explicit card limits, statement/minimum values and statement history; borrowed and owed debts with schedules and payment history; savings goals; and recent ledger activity/recorded expense totals.
- Fixed the obligation snapshot range to include the full next month. It now calculates a non-card required subtotal plus recorded card minimums, returns an exact minimum-only total only when every due card has a recorded minimum, and marks missing-card cases incomplete. Older unpaid items remain available as carry-in context.
- Added explicit unknown-minimum markers and instructions not to infer that a minimum is absent when it was simply not entered. Clarified that recorded activity is already reflected in current balances.
- Rewrote response guidance for a short direct answer, readable headings/bullets, concise calculation, one next step, and clearly labeled known totals versus missing inputs. Updated user-facing provider data disclosure and fixed the stale “chat is not stored” settings copy.
- Verification: the full integration/unit suite passed (43 passed, 1 environment-dependent backup test skipped), TypeScript passed, and `git diff --check` passed. No live provider call was made as part of this change.

## 2026-12-20 — Flexible minimum and debt payoff planning

- Added saved Home forecast modes for bare minimum recorded card dues, full card statement dues, and minimums plus a monthly extra payoff budget. Required loan installments and essential bills remain included in every mode.
- Added per-card payoff priority and routed extra budget to eligible card/loan balances by HIGH/MEDIUM/LOW priority, then known interest rate, then lower remaining balance. Home shows the planned amount and an allocation breakdown; it does not record payments.
- Added the selected strategy, extra budget, and debt/card priorities to the AI snapshot so Ask Spendwise can answer minimum-due and payoff-order questions from the same saved settings.
- Made missing current card minimums visible. The forecast conservatively reserves the full estimated card due until the minimum is entered, so the bare-minimum total is not presented as complete.
- Saved preferences and card priorities in financial backup/restore, with defaults for older backups. Added the behavior to the product handoff, style guide, and migration notes.
- Validation: Prisma client generation and TypeScript passed; `git diff --check` passed. No financial payment records are changed by this feature.

## 2026-12-20 — Guided overdue payment review

- Added a “Review all” action to the Payments overdue group. It opens the existing payment form as a sequential review queue with progress, “Save & next”, and “Not paid yet” actions.
- Each overdue item still requires its own actual paid date and account choice, with the existing option to avoid deducting from an already reconciled account. Skipping leaves the item unchanged; closing the review preserves all unreviewed items.
- Updated the handoff, product plan, and style guide to preserve per-item accounting and avoid unsafe inferred bulk payments.
- Validation: TypeScript and `git diff --check` passed. No test suite was run.

## 2026-12-20 — Spendwise PWA app icon

- Replaced the placeholder “S” tile with a custom evergreen-teal and mint rising-loop mark for installed PWA and browser use.
- Added 192px and 512px manifest icons, an iOS 180px touch icon, and a 32px favicon. Updated browser/PWA theme metadata and the shared icon guidance.
- Validation: confirmed generated assets have the declared dimensions and file formats; `git diff --check` passed.

## 2026-12-20 — Mobile viewport and focus polish

- Set the app viewport to scale 1 and disable user scaling to prevent accidental page zoom in the installed mobile app. Existing 16px form typography continues to prevent iOS input-focus zoom.
- Moved shared fields and date/time pickers away from focus rings on ordinary touch focus. Keyboard `:focus-visible` remains clear, and the global tap highlight stays disabled.
- Updated the product and style guides with the mobile interaction contract.
- Validation: TypeScript and `git diff --check` passed. No test suite was run.

## 2026-12-20 — Standalone PWA link callouts

- Disabled iOS Safari's long-press link preview for in-app anchors only while the app is running in standalone home-screen mode. Regular browser tabs retain Safari's link preview and actions.
- Reused the existing `display-mode: standalone` CSS detection; no user-agent detection or browser-wide link behavior changes were added.
- Validation: `git diff --check` passed. The behavior needs confirmation on the installed iPhone PWA; no iOS simulator/device is available in this workspace.

## 2026-12-20 — Standalone PWA text selection

- Disabled selection of static page content in standalone mode to avoid Safari text-selection handles and callouts while using the installed app.
- Kept selection enabled inside input, textarea, and editable text controls for normal editing and paste. Browser tabs retain normal text selection.
- Validation: `git diff --check` passed. Physical iPhone confirmation remains needed.

## 2026-12-20 — Optional everyday expense tracker

- Added a supporting Expenses screen, reachable from Home and the navigation drawer without adding another bottom tab. It records a short purchase name, amount, category, and date, and shows monthly totals and history.
- Users can link an expense to an active account to reduce its balance, leave account balances untouched, or mark the purchase as already reflected in the balance. Editing and deleting reverse linked account changes atomically.
- Added category persistence to the transaction ledger and financial backup/restore. The existing account reconciliation flow remains available for days when itemized logging is skipped.
- Verification: local migration applied and Prisma client generated. TypeScript and phone/desktop checks passed for account balance changes, card usage changes, statement due preservation, and the visible credit-card payment option (8/8 focused checks across both passes).
- Follow-up: added bank/cash and credit-card/pay-later payment methods. Card-linked expenses adjust current used limit and manual expected use but leave the issued statement due unchanged; edit/delete reverse the usage change.

## 2026-12-29 — Payment plan applies to Payments

- The saved payment plan previously changed only the Home forecast; Payments always listed and recorded full card dues. Payments now has a switcher for the same saved setting and shows each card's planned, minimum, and full amounts.
- Card payments recorded from Payments, including the overdue review, accept the minimum, the full due, or another amount. Part payments count toward the month's paid total and can be undone.
- A card whose minimum has been paid is now distinct from a card with no minimum entered, in Home, Payments, and Ask Spendwise. Full-dues mode no longer reports every card as missing its minimum.

## 2026-12-29 — Payments covered by someone else

- Loans with installments and recurring payments can name the person who pays them back, their share, and the date to start tracking. Each occurrence records its own receipts, before or after the lender is paid, including part payments and undo.
- By default their share is left out of “Still to handle”, safe to spend, and debt progress. A per-record option counts it until their money arrives.
- Money received ahead of the lender payment stays reserved, including for a later month, so it is not counted as spendable. Receipts are transfers, not income.
- “Money owed to me” derives what each person owes from the loan or bill, so nothing is entered twice. One-time debts and purchases made on the user's cards for others are not covered yet.
- Fixed checkboxes being invisible across the app (a global input reset removed their native look), and loan and payment dates defaulting to yesterday in the early morning.
