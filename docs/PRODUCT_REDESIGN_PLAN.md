# Spendwise Product Redesign Plan

Status: core finance screens exist; task-flow simplification is in progress; visual review and product roadmap continue
Decision date: 2026-12-20
Primary device: iPhone 17, installed web app (PWA)
Audience: one person managing income, spending, debt, EMIs, bills, liabilities, and savings

Visual implementation should follow [STYLE_GUIDE.md](./STYLE_GUIDE.md). That guide records the current palette/components and explicitly lists unresolved inconsistencies; it is a working source of truth, not a completion claim.

## 1. Product direction

Spendwise should become a calm monthly money cockpit. Its main job is to answer, at a glance:

1. What money do I have and what income is expected?
2. What must be paid, by when, and what is already overdue?
3. How much can I safely spend or save this month?
4. What is my debt and liability position, and is it improving?
5. What is the next best action for me today?

The product is not a generic transaction ledger. Transactions remain an internal accounting mechanism for balance changes, payment history, and reversals. The user-facing model is based on plans, obligations, accounts, and progress.

Everyday spending is optional to itemize. The Expenses screen provides a quick categorized log and preserves the existing balance-adjustment workflow for times when the user prefers to reconcile totals instead.

### Product promise

> “Tell me what is safe this month, help me not miss anything, and show me how to become debt-free with more savings.”

### Experience principles

- Calm before clever: show the few facts needed to make the next decision.
- One source of truth: every bill, EMI, card due, debt payment, and income occurrence has one canonical record.
- Time is explicit: today, overdue, this month, next month, and future debt schedule must never be mixed.
- Explain every number: users can tap a total and see exactly how it was calculated.
- Catch-up is normal: missed entries can be recorded later without corrupting the original due date or payment history.
- Progressive disclosure: simple setup first; lender schedules, principal/interest, and advanced settings when needed.
- Mobile first: thumb-friendly actions, short screens, bottom sheets, safe-area support, and no dense desktop dashboard squeezed onto a phone.

## 2. Information architecture

Use four primary destinations plus one prominent AI entry point:

| Destination | Primary question | What lives there |
| --- | --- | --- |
| **Home** | “Am I safe this month?” | Safe-to-spend, month status, overdue count, upcoming dues, savings target, debt progress |
| **Payments** | “What do I need to handle?” | Unified monthly checklist for EMIs, recurring bills, card bills, one-time debts, and income confirmations |
| **Accounts** | “Where is my money and what do I owe?” | Cash/bank accounts, cards, recurring commitments, loans/debts, detail and history |
| **Income & savings** | “What is coming in and what can I keep?” | Income sources, expected/received occurrences, savings goals, money owed to me |
| **Ask Spendwise** | “Help me understand or decide.” | AI chat grounded in the user’s current financial snapshot |

Settings should be reachable from the profile/menu, not compete with the four main destinations. Ask Spendwise should be available from Home, the top bar, and a floating mobile action, but should not take a permanent bottom-navigation slot.

Expenses is a supporting screen, not a fifth bottom tab. Link it from the Home add action and the navigation drawer so logging remains quick without crowding the dock.

### Canonical ownership

- A recurring bill is created and edited only in Accounts → Recurring; its monthly occurrence is handled in Payments.
- A loan or EMI is created and edited only in Accounts → Loans & debt; its installments are handled in Payments.
- A credit card statement is created and edited only in Accounts → Cards; its bill occurrence is handled in Payments.
- Expected income is created in Income & savings; receiving a specific occurrence is handled from Income or Payments.
- Money owed to the user is visible in Income & savings, clearly labelled as receivable rather than income already received.
- Everyday purchases can be optionally itemized in Expenses. Linking one to an account adjusts that account; selecting “Already included in my balance” saves the history without a second balance change. Editing and deleting reverse and reapply linked balance changes atomically.
- Home is a summary and action surface, never a second management screen.

## 3. Primary mobile experience

### App shell

- Bottom navigation: Home, Payments, Accounts, Income.
- Floating “Ask” button or a fifth compact tab only if it remains usable at 320px; otherwise keep Ask in the top bar and as a Home shortcut.
- Respect iOS safe-area insets and keep primary actions above the home indicator.
- Keep the installed app at a stable 1:1 viewport scale and avoid browser-only focus rings on touch; retain keyboard-visible focus for accessibility.
- Suppress Safari's long-press link preview inside the installed standalone PWA while preserving normal browser-tab behavior.
- Disable selection of static interface text in standalone mode while keeping editable fields selectable; browser-tab text selection remains normal.
- Minimum touch target: 44px. Avoid icon-only actions unless the icon has a visible tooltip/accessibility label.
- Use full-screen pages for reading and comparing; use bottom sheets for short create/edit/confirm tasks.
- Preserve section and filter state in the URL so refresh and browser back work predictably.

### Home: the daily decision screen

Top-to-bottom order:

1. Month switcher: “December 2026” with previous/next month.
2. **Safe to spend** hero card: amount, confidence/status, and a plain-language explanation.
3. Month health: expected income, required commitments, savings target, projected lowest balance.
4. Action queue: overdue first, then due soon, then items needing confirmation.
5. “This month” timeline: income and obligations ordered by date.
6. Debt progress: total remaining debt, this month’s principal reduction, next milestone.
7. Savings opportunity: target amount and one clear action, such as “Move ₹X after the 25th.”

The hero must distinguish:

- **Safe to spend**: money remaining after expected income, required commitments, and the configured buffer.
- **Available balance**: current balance across selected accounts.
- **Projected lowest balance**: the lowest point after dated income and payments.

Never use one label for all three.

### Payments: a reliable monthly checklist

Default view is the current month with segmented filters:

- All
- Overdue
- Due soon
- Paid
- Income to confirm

Each row shows name, type, due date, amount, status, and the account involved if known. The row action is contextual:

- Mark paid
- Record late payment
- Edit occurrence
- Mark unpaid / undo
- Skip only when the source supports skipping

Add a month picker and a “Show previous missed items” option. A missed occurrence remains attached to its original due date and can be recorded later with the actual paid date. Recording late should never silently move the obligation into the current month.

### Accounts: overview before management

Start with an overview summary:

- Total cash and bank balance
- Total card usage / available limit
- Total debt outstanding
- Monthly required commitments

Then use horizontal, scrollable section tabs:

- Bank & cash
- Cards
- Recurring
- Loans & debt

Each section needs a consistent list row, summary, empty state, add action, detail view, history, and archive/completed filter. Do not embed complete route pages inside another page.

### Income & savings

Separate three concepts visually:

- Expected income: money planned to arrive.
- Received income: money actually credited.
- Receivables: money someone else owes the user.

Show a monthly income timeline, confirm-late/early actions, and savings goals. Savings should be a planned commitment with a target date and amount, not an unexplained leftover number.

## 4. Financial model and monthly planning

Create a single canonical “obligation occurrence” read model consumed by Home and Payments. It should contain:

- Source type and source record ID.
- Occurrence/installment ID.
- Original due date.
- Scheduled amount.
- Principal and interest where applicable.
- Required/optional status.
- Current status: upcoming, due soon, overdue, paid, skipped, or cancelled.
- Actual paid date, actual amount, and payment account.
- Supported actions.

Planning rules:

- Use actual lender schedules when available; otherwise use a clearly labelled generated schedule.
- Preserve original due dates and payment history.
- Carry unpaid past occurrences into the current action queue as overdue.
- Keep paid items visible in the selected month.
- Treat card statement amount, minimum due, used limit, and available limit as different values.
- Show both required commitments and optional commitments; do not hide optional commitments inside the safe-to-spend calculation without telling the user.
- Allow the user to set a cash buffer and savings target, with the calculation visible.
- Let the user choose a saved monthly payment view: minimum recorded card dues, full card statements, or minimums plus a monthly extra debt budget. All non-card essential commitments remain due in each view. Priority payoff uses each debt/card priority, known APR, then remaining balance; it is only a plan and does not mark payments as paid.
- Call out cards with missing minimum-due data and use the full estimated amount as a conservative fallback until the user enters the statement minimum.

- A loan or recurring payment can be covered by someone else, fully or for a fixed share per payment. The default leaves their share out of the user's totals; the alternative counts it until their money is recorded. Money received before the lender is paid stays reserved. Covered items never receive the user's extra payoff budget.

Recommended safe-to-spend calculation:

`current eligible balance + confirmed/expected income − unpaid required occurrences − planned savings − cash buffer`

If income is unconfirmed or a date is uncertain, show a confidence warning and allow the user to include/exclude it. Never present uncertain income as guaranteed.

### Flexible everyday expense tracking

Spendwise must support two valid levels of detail:

- **Light tracking:** adjust/reconcile an account balance and record an optional reason or broad category. This is the default-friendly path for busy days.
- **Detailed tracking:** record individual expenses when the user wants deeper spending insight.

The optional detailed path is implemented at **Expenses** (Home add action and navigation drawer). It stores a short name, amount, date, and category, shows month totals and entries, and supports editing/deletion. Account-linked changes are reversed and reapplied atomically. Credit card purchases increase used limit and manual expected usage; they leave issued statement due amounts unchanged. Users can choose not to change a balance or mark an expense already reflected in it.

The app must not pretend that unrecorded daily spending is known. Home should show a tracking-confidence label such as “Based on planned commitments and current balances” and offer a quick “Adjust balance” action. Missing daily expenses must not block EMI, bill, debt, or savings planning.

Account reconciliation should record the date, account, amount, direction, and optional note/category. It should be reversible and visually distinct from a normal expense. Safe-to-spend uses the latest reconciled balance as its starting point and explains that daily spending is being managed through balance adjustments.

## 5. Debt, EMI, and liability experience

### Debt overview

Show:

- Total outstanding principal.
- Monthly EMI/required debt payments.
- Number of active debts.
- Principal reduced this month.
- Estimated debt-free date based on the current schedule.
- Interest remaining, clearly separated from principal.

### Loan/debt detail

Each detail screen should have tabs or sections for:

- Overview: principal outstanding, total paid, interest paid, next due.
- Schedule: every installment, original due date, amount, principal, interest, and status.
- History: actual payment events and reversals.
- Edit: schedule corrections, lender totals, paid-through date, and account defaults.

Support two setup paths:

1. Quick setup for a straightforward fixed EMI.
2. Lender schedule for variable first, middle, or final installments and official totals.

For existing debt, support “paid through date” and “catch up without changing account balance.” Make this distinction explicit in the UI.

## 6. Missed payments and late data entry

This is a first-class workflow, not an error case.

When the user opens Payments with missed items:

- Show an “X overdue” summary.
- Offer “Record now” and “I paid this earlier” paths.
- Let the user choose actual payment date, actual amount, and account.
- Preserve the scheduled due date.
- Explain any difference between scheduled and actual amount.
- Offer bulk catch-up only for safe, same-type occurrences; show a review before committing.

For a missed income occurrence, allow “received late,” “received a different amount,” or “not received.” Do not automatically alter future income rules.

All pay/unpay/catch-up operations must be atomic and reversible where the underlying account balance changed.

## 7. AI chat: “Ask Spendwise”

### Purpose

The chat should help the user understand their own data and compare plans:

- “Can I afford this purchase this month?”
- “Why is my safe-to-spend low?”
- “Which debt should I focus on?”
- “What happens if I pay an extra ₹5,000 toward this loan?”
- “List everything due before my next salary.”
- “Help me make a realistic savings plan.”

### Safety and trust model

- The server makes the AI request; never expose a Google AI Studio key in the browser.
- Send a structured, bounded read-only snapshot with account balances, current/next-month income forecasts, unpaid and paid commitments, card statement/minimum amounts and status, debt schedules and payment history, receivables, savings goals, and recent recorded ledger activity. Clearly mark dates and unknown/unentered amounts; do not imply unlogged purchases are covered.
- Let the user choose the provider and bring their own API key. Initial providers should use one adapter interface, with Google AI Studio/Gemini as the first provider option and room for other providers later.
- Store provider settings encrypted server-side where possible; never expose keys to client-side JavaScript, include them in backups by default, or send them to another provider.
- Clearly label AI output as guidance, not financial, tax, legal, or investment advice.
- The model may read the supplied snapshot and calculate scenarios, but may not directly change balances, mark payments paid, create debt, or delete data.
- Any proposed action must be shown as a preview and require explicit user confirmation in the normal app UI.
- Show “as of” date/time and data completeness warnings when the snapshot contains overdue or unconfirmed items.
- Keep recent conversations in an account-owned history the user can open and delete; exclude conversations from financial backups.
- Add rate limits, error states, timeout handling, connection testing, and an API-provider setting.

### Chat UX

- Suggested prompts on first open.
- Context chips such as “This month,” “Debt,” “Savings,” and “Upcoming dues.”
- Responses should include a short answer first, followed by “because” details and a small list of source figures.
- Scenario responses should show assumptions and the resulting change to safe-to-spend, debt-free date, or savings.
- Link every important answer back to the relevant Home, Payments, Account, or Income screen.

## 8. Visual and interaction direction

The visual language should feel like a calm personal tool, not an admin panel.

- Warm neutral background with one trustworthy primary accent and restrained semantic colors.
- Use color for status only: overdue, warning, paid, and positive progress.
- Large numeric hierarchy for safe-to-spend and debt totals; compact labels for supporting facts.
- Prefer cards only for summaries; use clean list rows for repeated records.
- Avoid multiple competing bordered boxes inside one another.
- Use one spacing scale, one radius scale, and one button hierarchy.
- Make the first screen scannable in under five seconds.
- Keep copy human: “Due tomorrow” is better than “D-1”; “You have ₹X left after required payments” is better than “Projected balance variance.”

Required states for every screen: loading, empty, error, offline/failed mutation, success, and destructive confirmation.

## 9. Delivery roadmap

### Phase 0 — Product foundation and data safety

- Freeze current data behavior with backup/restore round-trip fixtures.
- Define terminology and canonical obligation shape.
- Add this plan to the handoff docs.
- Decide the supported currency, timezone, and account balance semantics.

### Phase 1 — Make Home and Payments trustworthy

- Build canonical monthly occurrence service.
- Fix overdue carry-forward, paid visibility, late entry, and pay/unpay reversals.
- Redesign Home around safe-to-spend and the action queue.
- Redesign Payments as the monthly checklist.

### Phase 2 — Rebuild the mobile information architecture

- Simplify the app shell and bottom navigation.
- Make Accounts sections URL-addressable and consistent.
- Remove duplicate/legacy management surfaces.
- Add responsive and accessibility checks at iPhone widths, especially 320px and 393px.

### Phase 3 — Debt and savings clarity

- Finish lender-schedule setup and debt detail.
- Add paid-through and catch-up flows.
- Add debt progress and multiple savings goals. Each goal can be added, edited, paused, completed, archived, or deleted, with a target amount, current amount, target date, priority, and optional linked account.
- Make income confirmation and receivables clear.

### Phase 4 — Ask Spendwise

- Add server-side provider adapter, encrypted BYOK settings, and secret handling.
- Implement read-only context snapshots and suggested prompts.
- Add scenario calculations with assumptions.
- Add privacy controls, deletion, rate limits, and failure states.

### Phase 5 — Polish and release confidence

- Apply visual system consistently.
- Add end-to-end tests for the four main destinations and missed-payment flows.
- Add backup/restore, financial invariant, responsive, and accessibility gates.
- Run a real-device PWA pass on iPhone 17: install, safe areas, keyboard, sheets, navigation, offline failure, and return-from-background behavior.

## 10. Release gates

Do not ship the redesign until:

- Home and Payments use the same obligation data and totals.
- A missed EMI can be recorded later without changing its original due date.
- Pay and undo restore account and debt balances exactly.
- Principal and interest are separately visible for loans.
- Completed debt and payment history remain accessible.
- No API key is shipped to the client.
- AI cannot mutate financial data without an explicit, reviewable confirmation flow.
- Backup restore is validated and leaves data unchanged on failure.
- The primary flows work at iPhone widths with a thumb-friendly layout.
- A new user can understand the current month without reading documentation.

## 11. First implementation slice

The first build slice should be deliberately small:

1. Redesign the app shell and Home screen.
2. Introduce the canonical obligation read model.
3. Rebuild Payments with overdue, due soon, paid, and late-entry states.
4. Add a month picker and visible safe-to-spend calculation breakdown.
5. Do not start AI chat until the figures shown by Home and Payments are trusted.

This gives the user a useful daily product before adding more configuration or AI surface area.

## 12. Current implementation snapshot and visual audit

This section records what is actually present in the repository as of the latest UI review. The shared visual foundation and automated route checks are in place; device-size and installed-PWA screenshot review remain open.

### Implemented

- Home has a redesigned finance hero, month selector, month-at-a-glance panel, prioritized action list, debt-progress summary, upcoming items, and quick access cards.
- Payments has month navigation and All, Overdue, Due soon, and Paid filters.
- Accounts uses URL-backed sections.
- Multiple savings goals have a data model, migration, API, and Income screen.
- Savings goals can set a monthly contribution; Home subtracts the remaining monthly goal allocations from safe-to-spend and exposes the full calculation. Contributions are planning allocations only and are never moved automatically.
- Ask Spendwise has user-managed Gemini/OpenAI keys encrypted server-side, a read-only financial snapshot, persistent per-user conversations with recent history and deletion, a sticky composer, no bottom dock on the chat route, and a top-bar entry point. Provider keys and conversations are excluded from financial backups; chat cannot mutate money records.
- The AI snapshot includes current and next-month income entries, paid/unpaid commitment occurrences with minimum-versus-full reserve rules, card statement history and missing-minimum markers, all active borrowed/owed debts with schedules and recent payments, savings goals, and up to 200 ledger activities across the last three months. Response instructions require direct, concise totals and explicit unknowns; a missing minimum is no longer described as no minimum.
- Home combines overdue payments, a projected buffer shortfall, payments due within seven days, and past income awaiting confirmation into one ordered “Needs your attention” list. Each payment link opens the matching Payments filter.
- Home shows a first-use setup guide until a starting account and supported monthly income source are configured; recurring payments and savings goals are presented as optional additions.
- Past income confirmation opens one review sheet for actual amount, date, and destination account, with an option not to credit the balance twice. Skipping a payday remains a separate action.
- “Money owed to me” records can be added, edited, partially received with an actual receipt date, reviewed after completion, and reopened by undoing receipts. Editing the original total preserves recorded repayments; records with repayment history require undo before deletion.
- Everyday Expenses has a compact categorized add/edit/delete flow, month history and totals, and an option to log an item without changing a balance. Bank/cash-linked expense changes are reversed when edited or deleted. Card purchases update card usage and manual expected use while preserving issued statement amounts. Daily logging remains optional; account balance adjustment remains supported.
- The Payments filter says “Upcoming” for all unpaid occurrences in the selected month; Home reserves “due soon” for payments within seven days.
- The app shell has iOS safe-area handling, installed-PWA metadata, a floating rounded navigation dock, and a portal-based drawer.
- `SlidingTabs` provides the moving active background for switchers and filters. The bottom dock uses the same `SlidingIndicator` motion primitive while retaining its navigation layout.
- Shared Button, Card, form field, sheet, and segmented-control primitives have received visual updates; dashboard hero and quick-access composition have been extracted into feature components.
- Semantic light/dark theme tokens drive shared Tailwind colors; broad dark utility overrides have been removed.
- Automated verification passed 42 accessibility/overflow checks across ten screens in light and dark at 320px phone and desktop widths, including sheet focus handling. Mobile recurring-payment and lender-schedule flows passed; month and dock indicator movement was verified at phone width.

### Remaining visual review and incomplete work

- Automated accessibility and overflow checks cover representative routes, but visual screenshot comparison has not yet covered every viewport and state described below.
- The dock and switcher geometry should be visually checked at 375, 393, and 430 CSS px for centered placement, complete labels, and consistent gutters.
- Inspect real iPhone installed-PWA behavior: safe areas, status bar, keyboard, scrolling, and the dock while sheets/drawer are open.
- Review button and surface density, contrast, and spacing across routes and both themes against screenshots; automated checks cannot judge visual polish.
- Component modularization is underway rather than complete. Continue with focused feature components after visual contracts are stable.

## 13. User-flow audit and simplification

The app has useful finance screens, but the end-to-end experience is not yet a completed simplification. Treat the following as an active product workstream, not as visual polish.

### What exists today

- Home shows a safe-to-spend estimate, current/next-month view, upcoming money, overdue count, and shortcuts.
- Payments brings current-month and carried-over overdue obligations into one list with status filters and pay/undo actions.
- Accounts sections own bank balances, cards, recurring commitments, and loans/debts. Income owns planned income and savings goals.
- Account reconciliation supports the user's lighter tracking style by adjusting a balance without itemizing every expense.
- Loans & debt now summarizes principal outstanding, monthly EMIs, scheduled future repayments and schedule interest; each loan row surfaces its next installment date and amount.

### Friction addressed in the latest iterations

- Overdue payments now have a late-entry action with separate due and actual payment dates, and an option to avoid a second account balance deduction.
- Savings goals now accept monthly contributions; the safe-to-spend calculation shows how those allocations, income, required payments, and the safety buffer affect the result.
- The debt list now shows combined liability figures and next scheduled installments.

### Remaining friction

- The Home debt summary is intentionally concise; full schedules and lender-level detail remain in Accounts → Loans & debt.
- Payments still records each obligation individually because due date, actual paid date, and balance handling can differ. “Review all” now guides the user through overdue items in sequence, with an explicit skip action; it does not mark a batch paid or infer payment dates.
- Multiple past paydays still require one review at a time.
- Forecast math has automated coverage for required/optional dues, past paydays, buffers, and savings contribution caps; it still needs a visual review with the user's actual account setup and dates.

### Simplified target journeys

1. **Check this month:** Home answers what is available, what income is expected, what must be paid, and what is safe to spend. A single action list prioritizes overdue items, then upcoming dues, then income that needs confirmation.
2. **Catch up a payment:** Open an overdue item → choose its actual payment date → choose the account if Spendwise should adjust it, or select “I already updated my account balance” to record the payment without changing that balance → save. Keep the scheduled due date unchanged and show the item as paid in history.
3. **Track a busy month:** Reconcile a real account balance when convenient. Do not require daily expense entry. When later marking a missed obligation paid, let the user avoid a second balance deduction.
4. **Plan from income:** Confirm expected paydays and in-hand amounts → review required dues and the lowest projected balance → set a realistic savings goal → get a plain-language safe-to-spend result.
5. **Understand debt:** Open one debt overview with remaining principal, next installment/date, total future payable, and interest clearly separated; use the schedule only when the user needs detail.

### Work sequence

- **Implemented first slice:** clarify late-payment recording, preserve its actual date, and prevent double-adjusting balances when users reconcile first. Debt list now shows aggregated liabilities and each loan's next scheduled installment.
- **Implemented monthly-plan slice:** add an explicit monthly allocation to each savings goal, deduct those allocations from safe-to-spend, and show the calculation and what optional commitments are excluded. No money is transferred automatically.
- **Implemented action slice:** Home now orders urgent tasks and deep-links Payments into the relevant filter; payments due within seven days and unresolved past paydays are included.
- **Implemented setup slice:** guide first-time setup through a starting account balance and expected monthly income, then remove the guide when both are configured.
- **Implemented confirmation slice:** past income opens one review sheet for its actual amount/date and balance behavior; skipped paydays remain explicit. The Payments status name now matches the full selected-month range.
- **Validated:** monthly-plan math for required and optional dues, confirmed and unconfirmed income, cash buffer, current/next month, and savings contribution caps. A negative safe-to-spend now raises an attention step even when liquid projected balance itself stays above the buffer.
- **Implemented debt snapshot:** Home now shows total outstanding principal, monthly debt payments, principal reduced in the selected month, and known future interest, with a direct link to debt details.
- **Completed first-use visual review:** browser screenshots checked at 375, 393, and 430 CSS px in both themes. Populated account-specific forecast review and installed-device PWA checks remain open.
- **Then:** validate the journeys on an iPhone-sized screen in both themes, including back navigation, failed saves, and late entry.
- **After the core journeys are clear:** start Ask Spendwise AI, then continue the visual screenshot pass and route-level modularization.

## 14. Visual system consolidation plan

Use the following sequence to close visual gaps without losing track of the larger product roadmap.

### Step 1 — Establish semantic design tokens

Define light and dark values for page canvas, primary surface, raised surface, inset surface, border, primary text, secondary text, muted text, accent, success, warning, and danger. Put them in one source of truth and map Tailwind classes to those tokens. Remove broad rules that recolor generic utility classes after the fact. Keep one semantic role per token and avoid page-specific raw hex except for intentional illustrations/hero artwork.

### Step 2 — Normalize shared controls

Use shared primitives for primary, secondary, quiet, and destructive buttons; segmented selectors; tabs; badges; fields; cards; banners; and sheets. Set a deliberate mobile scale for heights, horizontal padding, radius, icon gap, font size, and press feedback. Custom controls must document why they differ from the shared primitive.

### Step 3 — Fix navigation as one component system

- Bottom dock: on mobile, use nearly the full available viewport width with consistent side gutters (about 12–16px), four equal destinations, complete labels, and a smoothly sliding active indicator. Do not let the pill shrink to its contents or look like a small floating capsule.
- On wider screens, keep a centered pill with a comfortable max width; the dock should not become a full-width footer bar.
- The indicator position must be based on the selected route index and animate with the same easing as other segmented controls.
- The outer fixed wrapper must remain transparent; only the pill owns a surface, border, and shadow.
- Top bar and dock should share the same theme tokens, translucency level, and border treatment without appearing as full-width detached bars.
- Check standalone iOS safe areas and browser mode independently.

### Step 4 — Audit every view in both themes

Review these routes at phone and desktop widths in light and dark themes: Home, Payments, each Accounts section, Income and savings goals, Settings, login, and registration. For each, inspect default, selected, pressed, disabled, loading, empty, error, overdue, success, sheet-open, and drawer-open states. Capture screenshots and record defects in this plan/history before marking a route complete.

Required viewport set: 320×740, 375×812, 393×852, 430×932, and 1280×800 CSS px. For iPhone PWA, separately check installed standalone mode, status bar, home indicator, keyboard, and bottom dock safe area.

### Step 5 — Contrast and sizing gates

- Text and icon contrast must be readable in both themes, including subdued/unselected controls.
- Primary mobile tap targets should be at least 44×44 CSS px; labels must not clip or ellipsize on the main navigation.
- Buttons should use consistent compact mobile padding; avoid oversized shadows, stacked borders, and bulky pills.
- Status colors must retain meaning and readable text in both themes. Do not map all dark-mode warning backgrounds to the same red tint.
- Verify reduced-motion behavior and ensure active indicators still update without animation when requested.

### Step 6 — Modularize after the visual contracts are stable

Extract the Home hero, month summary, overdue notice, upcoming list, quick links, and plan fetch/state into focused components/hooks. Keep shared visual primitives in `components/ui`; keep feature components under `components/<feature>`. Avoid giant one-line JSX blocks. Extract one route at a time and preserve behavior with focused tests and screenshot comparison.

### Next work item

Settings and Loans & debt now use focused feature components while preserving current behavior. Settings sections live in `components/settings`; loan form, detail/payment flow, and list card live in `components/accounts/loans`, with `LoansPanel` coordinating data and filters. The complete 72-case Playwright suite passed before the Settings extraction; focused browser checks passed after it (5/5 for Settings/restore and 2/2 for lender-schedule payment after Loans modularization). TypeScript, whitespace checks, and all 11 unit tests pass. The full suite covered phone and desktop navigation, sliding indicators, payment and lender-schedule flows, restore, Ask Spendwise setup, all twelve route/section destinations in light and dark themes, and sheet keyboard/accessibility behavior. The first-use Home screenshot matrix at 375, 393, and 430 CSS px has light/dark coverage; the forecast arithmetic and Home debt summary have unit/integration coverage.

A representative populated Home review is complete at 393px in light and dark themes. It exposed a misleading ₹0 optional-payment row and an overdue-only “Coming up” list; both are corrected. The hero now identifies a positive month-end remainder as such when the dated balance forecast has a timing gap. The user's installed iPhone screenshot exposed excessive space below the dock; the standalone phone offset and scroll padding have been adjusted and need on-device confirmation. Next, compare the monthly forecast with the user's actual records, finish the installed PWA review on iPhone 17, and verify live AI responses using a user-owned provider key. Finish the remaining release gates after those environment-specific checks.
