# Spendwise UI Style Guide

Status: semantic theme foundation and shared control updates implemented; full route visual review remains
Primary target: iPhone 17 installed PWA, with responsive browser support
Source of truth for: colors, typography, spacing, controls, navigation, motion, and accessibility

Read this guide before adding or restyling UI. Update it when a shared design decision changes. Do not treat a one-off screenshot tweak as a design token.

## App icon

- Use the deep evergreen-teal field and mint rising-loop mark in `public/icon-512.png` as the Spendwise PWA identity. Keep the mark centered and legible at small sizes; do not add text to the icon.
- `public/icon-192.png`, `public/apple-touch-icon.png`, and `public/favicon.ico` are generated from the same artwork. Keep the manifest, browser metadata, and iOS home-screen icon in sync when updating the brand mark.

## Current visual direction

Spendwise should feel like a calm, polished personal finance companion: warm light canvas, soft graphite dark theme, restrained teal identity, clear money figures, and minimal decorative chrome. It should feel at home on iOS while remaining recognizably a web app that works at desktop widths.

The visual hierarchy is:

1. Important money figure or next action.
2. Supporting context and date/status.
3. Secondary controls and metadata.

Avoid heavy card stacks, dense admin tables, unnecessary gradients, strong shadows on every control, and bulky buttons.

## Color system

### Current palette in code

| Role | Current value | Current implementation |
| --- | --- | --- |
| Primary teal | `#0f766e` | `tailwind.config.ts` `primary` |
| Primary pressed/hover | `#115e59` | `tailwind.config.ts` `primary.hover` |
| Light canvas / surface | `#f4f7f8` / `#ffffff` | `--canvas` / `--surface` |
| Dark canvas / surface | `#111719` / `#192124` | Dark `--canvas` / `--surface` |
| Raised / subtle surface | Light `#f8fafb` / `#edf2f3`; dark `#202a2e` / `#263236` | `--surface-raised` / `--surface-subtle` |
| Border | Light `#dce4e6`; dark `#344246` | `--line` |
| Text | Primary `#17212b` / `#edf4f3`; secondary `#475569` / `#c1cdcf`; muted `#5f6b7b` / `#9baaad` | `--text-*` |
| Accent | Light `#0f766e`; dark `#5cc4b5` | `--accent`, `--accent-strong`, `--accent-soft` |
| Status | Success `#16803c` / `#77cf91`; warning `#a85a08` / `#edb45e`; danger `#be3452` / `#ff9cac`; info `#2563eb` / `#7bb7ff` | Semantic status tokens and matching `--on-accent` / `--on-danger` action foregrounds |

Tailwind consumes semantic variables for primary, status, surface, border, and text utilities. Keep intentional illustrations and the dashboard hero as feature colors; use semantic roles for controls, statuses, and ordinary surfaces. Avoid adding broad dark-mode utility overrides.

Token colors expose RGB channels for Tailwind opacity modifiers. Keep the channels in sync with their hex values so tinted fills, borders, and focus rings render consistently in both themes. Do not use plain `var(--token)` for a utility that relies on `/opacity`.

### Semantic roles

Use semantic roles rather than raw color names in feature UI:

- `canvas`: page background.
- `surface`: card, dock, drawer, and sheet background.
- `surface-raised`: inputs, inset panels, selected controls.
- `surface-subtle`: quiet badges and grouped controls.
- `border`: dividers and control outlines.
- `text-primary`, `text-secondary`, `text-muted`.
- `accent`: primary interactive controls and links.
- `success`, `warning`, `danger`: state and feedback only.

Use status colors with a matching readable foreground and low-intensity background in both themes. Do not turn every dark warning into the same red tint. Avoid hardcoded hex colors in feature pages unless the color is part of a deliberate illustration or hero treatment.

### Dark mode

- Use soft graphite surfaces, not pure black.
- Keep clear separation between canvas, surface, and raised surface.
- The selected control must remain readable; unselected labels must also remain legible.
- Never rely on color alone for overdue/paid/warning states; pair color with text or an icon.
- Test menu, sheet, card, input, disabled, pressed, warning, and destructive states.

## Typography

- Use the system stack: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", sans-serif`.
- Use tabular numerals for currency and aligned financial figures.
- Page title: 24–32px, semibold/bold, tight tracking.
- Section title: 16–19px, semibold.
- Main body: 14–16px.
- Supporting text: 12–13px; avoid going below 11px for important information.
- Labels should use sentence case. Avoid excessive all-caps labels and letter spacing.

## Spacing, shape, and elevation

- Use a 4px base spacing rhythm: 4, 8, 12, 16, 20, 24, 32.
- Main phone page gutters: 16px; allow 12px only for dense, edge-to-edge lists.
- Card padding: 14–20px depending on density.
- Standard controls: 40–44px high; primary form actions: 44–48px.
- Standard control radius: 12–16px. Large summary cards: 20–28px. Pills only for segmented controls and the mobile dock.
- Use elevation sparingly: one soft shadow for floating surfaces, very light shadow for cards, none for plain list rows.
- Avoid nested borders and cards inside cards unless the hierarchy genuinely requires them.

## Buttons

Use `components/ui/button.tsx` for normal buttons.

- Primary: one main action per region; teal fill and white label.
- Outline: secondary action; subtle outline and neutral surface.
- Ghost: low emphasis and icon actions.
- Danger: destructive action, with explicit wording and confirmation where appropriate.
- Keep button height and horizontal padding compact on mobile. Icon/text gap should be consistent.
- Icon-only controls require an accessible name and a 44px touch target even when the visible glyph is small.
- Avoid per-page custom padding/radius. If a control needs a new style, add a shared variant and document it here.

## Segmented controls and tabs

Use `SlidingTabs` from `components/ui/SlidingTabs.tsx` for switchers, filters, and content tabs. `SegmentedControl` and `SectionTabs` are compatibility wrappers around it; prefer the shared component directly in new UI. The bottom dock uses its `SlidingIndicator` primitive.

- Render one animated indicator behind the selected item.
- Reuse the same moving-indicator primitive and easing curve across selectors and the bottom dock; the dock keeps its own icon-and-label link layout.
- Keep the indicator mounted during value changes; async content refreshes should retain the existing view and show an updating state instead of replacing the switcher.
- Keep active and inactive labels readable in light and dark themes.
- Use tab semantics and preserve keyboard arrow navigation for content tabs.
- Use a separate tab panel only when the interaction represents actual page sections.

## Navigation and app shell

- Main destinations: Plan, Payments, Accounts, Income.
- Mobile dock: rounded pill, nearly full available phone width with 12–16px side gutters, four equal destinations, fully visible labels, and a sliding active indicator.
- Wider layouts: centered pill with a comfortable max width; do not expand it into a full-width footer.
- The dock wrapper is transparent. Only the pill itself has background, border, and shadow.
- Top bar and dock share surface/translucency/border tokens, but must not look like disconnected website chrome.
- Respect `viewport-fit=cover` and safe-area insets in standalone mode.
- Keep the app viewport at scale 1 to avoid accidental mobile zoom; keep inputs, selects, and textareas at 16px or larger so focusing a field does not trigger iOS auto-zoom.
- Remove browser focus decoration from touch taps. Keep one clear semantic focus indicator for keyboard navigation; do not globally erase `:focus-visible`.
- In installed standalone mode only, disable iOS Safari's long-press link preview on in-app anchors. Keep the preview available in ordinary browser tabs.
- In installed standalone mode, prevent selecting static interface text and content. Preserve text selection in inputs, textareas, and editable text controls so editing and paste continue to work. Keep normal browser-tab selection unchanged.
- On standalone phones, place the dock within the bottom safe-area band with `max(8px, safe-area-inset-bottom - 12px)`. Match scroll padding to this offset so the last action can clear the pill.
- Drawer and sheets mount above the shell and animate in/out consistently.

## Ask Spendwise chat

- The chat route hides the bottom dock so it never covers a message or composer. Keep the global top bar and its chat shortcut available from other routes.
- Keep the composer fixed to the bottom of a viewport-sized chat shell, above the iOS safe area and keyboard. The message list owns vertical scrolling; the composer must not scroll away with it. Measure its rendered height so the last message can scroll clear of the composer.
- Use a rounded, full-width mobile composer surface with a 16px or larger text field. Enter sends; Shift+Enter inserts a line break. Leave enough list padding for the final message to clear the composer.
- Recent chats and new chat actions belong in the chat header. Show history in a native-style sheet with clear titles, recency, active-chat state, and individual deletion. Conversation history is per-user and deletable; format common provider Markdown (headings, bold, italics, and bullets) as text, never injected HTML.
- Keep provider setup and the saved-plan context note visible without competing with the conversation. Honor reduced motion for message scrolling and transitions.

## Everyday expenses

- Keep everyday expense logging optional. Home and the drawer link to the Expenses screen; do not add a fifth bottom dock destination.
- Ask for only the details needed to recognize a purchase: short name, amount, category, date, and payment method. Payment methods include bank/cash accounts and credit cards/pay later.
- Account purchases reduce the selected account. Card purchases increase current used limit and manual expected use; keep issued statement due and minimum due unchanged. Also support logging without a balance change when it is already reflected.
- When editing or deleting a linked expense, reverse its old account or card usage change and apply the new one in the same database transaction. Preserve category and payment method in financial backups.
- Show month total and a dated list, with edit/delete actions available from each item. Keep the add action visible near the top on mobile.

## Monthly payment strategy

- Place the saved payment strategy near the monthly forecast, using the shared `Select`, `Input`, and `Button` controls.
- Offer “Bare minimum due”, “Full card statement dues”, and “Minimums + priority payoff”. Clarify that non-card essential payments stay in every plan.
- Show missing card minimums in a warning with a direct path to Cards. A missing value means the forecast uses the full estimated amount; never describe it as a zero minimum.
- Payments has the same saved plan as a `SlidingTabs` switcher (“Minimum due”, “Full dues”, “Min + extra”). Card rows show the plan's amount plus both minimum and full values, and recording a card payment lets the user choose minimum, full, or another amount. Once the minimum is paid, say so; do not report it as missing.
- In priority mode, show the entered extra monthly budget and a short allocation list. Keep the control clear that this is a forecast, not a payment action.

## Payments covered by someone else

- Loans and recurring payments share the `CoverFields` form block (“Someone else pays this back”). Record money with the shared `ReceiptSheet` from Payments or Income.
- Payments lists fully covered, uncounted items under “For others” with the full lender amount and who it is waiting for. Overdue ones stay under “Overdue”: the lender still expects the money from the user.
- Always say whether a covered amount is in the user's total. Never show received money as income.

## Cards, lists, and status feedback

- Use `Card` for summaries and meaningful grouped content, not every row.
- Use `RecordList`/`RecordRow` patterns for repeated records.
- Keep overdue, paid, upcoming, and expected-income states consistent wherever shown.
- Alerts should state what happened and the next useful action.
- Loading, empty, error, success, and destructive states must use shared patterns.
- Payments may offer a guided overdue review queue. Show per-item progress, preserve the original due date, ask for the actual paid date for each item, and let the user skip unpaid items. Do not replace this with a bulk paid action that guesses dates or balance behavior.

## Motion and touch

- Use the shared motion classes in `app/globals.css`: `native-press`, `native-route`, sheet/drawer transitions, and segmented indicator motion.
- Press feedback should be subtle; avoid spring bounce or large scaling.
- Typical state transitions: 180–380ms with the existing ease-out curve.
- Respect `prefers-reduced-motion` for all new animations.
- Avoid animating large content blocks when a small indicator or opacity transition is enough.

## Responsive and accessibility rules

- Verify 320, 375, 393, and 430 CSS-pixel phone widths plus 1280px desktop.
- Important touch targets are at least 44×44px.
- No clipped navigation labels, horizontal page scroll, or covered actions behind the dock/home indicator.
- Maintain visible focus indicators and semantic labels.
- Keep iOS input font size at 16px or larger to prevent browser zoom.
- Test light and dark themes separately; passing TypeScript does not count as visual verification.

## Shared component map

| Component | Location | Use |
| --- | --- | --- |
| `Button` | `components/ui/button.tsx` | Primary, outline, ghost, destructive controls |
| `Card`, `Badge`, `ProgressBar` | `components/ui/display.tsx` | Summary and grouped surfaces |
| `Input`, `Select` | `components/ui/fields.tsx` | Labeled form controls |
| `Sheet`, `ConfirmDialog` | `components/ui/sheet.tsx` | Mobile form/detail sheets and confirmations |
| `PageContainer`, `SummaryCard`, `RecordList`, `RecordRow`, `EmptyState`, `LoadingState`, `InlineError`, `FormSection` | `components/ui/page.tsx` | Shared page rhythm, summaries, records, and states |
| `SegmentedControl`, `SectionTabs` | `components/ui/page.tsx` | Animated segmented selectors and section tabs |
| `SlidingTabs`, `SlidingIndicator` | `components/ui/SlidingTabs.tsx` | Canonical moving active pill for switchers, filter tabs, and bottom navigation; use `tone="inverse"` on dark saturated surfaces |
| Main dock and app shell | `app/(app)/layout.tsx` | Route navigation and safe-area layout |
| Drawer and top bar | `components/layout/TopBar.tsx` | User menu and global header |
| Settings AI entry, profile, password sections | `components/settings/AccountSettingsSections.tsx` | Reusable settings content sections; route owns data and save operations |
| Settings backup/restore and destructive data actions | `components/settings/DataManagementSections.tsx` | Preview before restore, confirm replacement, and confirm data clearing |
| Loan form, debt details/payments, and loan summary card | `components/accounts/loans/` | Focused loan sections; `LoansPanel` coordinates data, filters, and sheets |
| Money owed records and repayment history | `components/income/MoneyOwedPanel.tsx` | Add/edit, active/received tabs, dated receipts, undo, and guarded deletion |
| Optional everyday expense tracking | `components/expenses/ExpenseTracker.tsx` | Month totals/history, quick add/edit/delete, category and account balance handling |
| Home upcoming income and payments | `components/dashboard/DashboardUpcoming.tsx` | Show dated upcoming items and actual amounts; overdue actions live in the attention list |

Before adding a duplicate, extend the shared component if the behavior is genuinely reusable. Feature-specific composition belongs under `components/accounts`, `components/income`, or a new feature folder.

## Current known gaps

- Browser screenshots now cover the first-use Home view at 375, 393, and 430 CSS px in both themes and a representative populated Home view at 393px in both themes; automated route checks cover all twelve screen/section destinations, including Ask Spendwise, at 320px phone and desktop widths in both themes. Review the user's actual populated data and inspect installed iPhone PWA safe areas, keyboard, dock, drawer, and overlays in both themes.

## Implemented in the latest consistency pass

- Added semantic light/dark variables and connected Tailwind's shared color utilities to them; removed broad dark utility recoloring rules.
- Token colors expose RGB channels so Tailwind opacity modifiers (for example `bg-danger/10` and `border-primary/20`) render consistently instead of falling back to unexpected colors.
- Removed the dark-only `gray-950` body canvas override; the app shell now follows the same semantic canvas tokens as every route.
- Shared tabs and payment filters use semantic surfaces with a sliding active indicator.
- All tab-like switchers must use `SlidingTabs`; the bottom dock reuses its `SlidingIndicator`. The inverse tone keeps selected text dark on its light indicator in the dashboard hero. Honor `prefers-reduced-motion`.
- The bottom dock, moving dock indicator, and compact switchers use full pill rounding (`9999px` / `rounded-full`) for a consistent shape language.
- Dashboard hero and quick-access composition now live in `components/dashboard/` with theme-aware supporting surfaces and statuses.
- Intentional fixed colors remain limited to the dashboard hero, institution logos, and overlays. Keep ordinary controls, statuses, and surfaces on semantic tokens.
- Automated verification: the complete 72-case Playwright suite passed on 2026-12-20. It covers phone and desktop navigation, the shared sliding indicators, payment and lender-schedule flows, restore, all twelve destinations in light and dark themes, sheet keyboard behavior, and accessible icon names.
- First-use Home screenshots were reviewed at 375, 393, and 430 CSS px; installed iPhone PWA review and populated-data screenshots remain outstanding. Automated accessibility/overflow checks currently use 320px phone and desktop sizes.

## Change process

For any shared style change:

1. Update the shared token/component first.
2. Check all known consumers with `rg` before changing a shared selector.
3. Review light and dark screenshots at phone and desktop sizes.
4. Record meaningful design decisions in `docs/PLAN_HISTORY.md`.
5. Update this guide if a token, component contract, or interaction rule changes.
