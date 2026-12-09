# Feature plan: Monthly Budget

## 1. Existing system (Part A)

**Architecture:** [design/final/architecture.puml](../../design/final/architecture.puml) shows a Next.js App Router browser application backed by tRPC. React pages and shared components call tRPC through [src/trpc/client.tsx](../../src/trpc/client.tsx); requests enter through [src/app/api/trpc/[trpc]/route.ts](../../src/app/api/trpc/[trpc]/route.ts), dispatch through [src/trpc/routers/_app.ts](../../src/trpc/routers/_app.ts) and [src/trpc/routers/groups/index.ts](../../src/trpc/routers/groups/index.ts), and reach procedure implementations in [src/trpc/routers/groups/](../../src/trpc/routers/groups/). Procedures validate Zod schemas from [src/lib/schemas.ts](../../src/lib/schemas.ts), invoke server helpers in [src/lib/api.ts](../../src/lib/api.ts), and persist through [src/lib/prisma.ts](../../src/lib/prisma.ts) and the Prisma client generated from [prisma/schema.prisma](../../prisma/schema.prisma). PostgreSQL is the database.

**Data model:** [design/final/data-model.puml](../../design/final/data-model.puml) describes a `Group` that owns many `Participant`, `Expense`, and `Activity` records. An `Expense` belongs to one group and one payer, has a date and integer minor-unit amount, and connects to the participants it is split among through `ExpensePaidFor`. Categories classify expenses, recurring links track recurring series, and activities record group mutations. The model is sufficient for expense spending totals, but it has no budget field today.

**Request trace — “add an expense”:** The browser starts at [src/app/groups/[groupId]/expenses/create/page.tsx](../../src/app/groups/[groupId]/expenses/create/page.tsx), which renders [src/app/groups/[groupId]/expenses/create-expense-form.tsx](../../src/app/groups/[groupId]/expenses/create-expense-form.tsx). The form is implemented by [src/app/groups/[groupId]/expenses/expense-form.tsx](../../src/app/groups/[groupId]/expenses/expense-form.tsx) and submits `expenseFormValues` through `trpc.groups.expenses.create`. The call enters [src/trpc/routers/groups/expenses/create.procedure.ts](../../src/trpc/routers/groups/expenses/create.procedure.ts), validates with `expenseFormSchema` in [src/lib/schemas.ts](../../src/lib/schemas.ts), and calls `createExpense` in [src/lib/api.ts](../../src/lib/api.ts). `createExpense` verifies the group and participants, logs an activity, and writes the expense plus paid-for splits with `prisma.expense.create`. PostgreSQL receives the insert through [src/lib/prisma.ts](../../src/lib/prisma.ts) and [prisma/schema.prisma](../../prisma/schema.prisma).

## 2. Existing code I will change

- [prisma/schema.prisma](../../prisma/schema.prisma) — add the nullable integer monthly budget field and relation-free field on `Group`.
- [src/lib/schemas.ts](../../src/lib/schemas.ts) — extend `groupFormSchema` with the budget value and validation.
- [src/lib/api.ts](../../src/lib/api.ts) — include the budget when creating or updating a group and reuse the existing group query for Stats data.
- [src/trpc/routers/groups/create.procedure.ts](../../src/trpc/routers/groups/create.procedure.ts) — accept budget as part of the existing create payload through the changed group form schema.
- [src/trpc/routers/groups/update.procedure.ts](../../src/trpc/routers/groups/update.procedure.ts) — accept and persist budget changes through `updateGroup`.
- [src/components/group-form.tsx](../../src/components/group-form.tsx) — add a monthly-budget input to group create/edit UI and send its value in the existing form payload.
- [src/app/groups/[groupId]/edit/edit-group.tsx](../../src/app/groups/[groupId]/edit/edit-group.tsx) — populate the changed form from `groups.getDetails` and refresh both group and Stats data after save.
- [src/trpc/routers/groups/stats/overview.procedure.ts](../../src/trpc/routers/groups/stats/overview.procedure.ts) — accept the displayed local month and return budget and current-month spending fields.
- [src/app/groups/[groupId]/stats/page.client.tsx](../../src/app/groups/[groupId]/stats/page.client.tsx) — pass the current local month into the overview query and render the new budget card.
- [src/app/groups/[groupId]/stats/monthly-budget-card.tsx](../../src/app/groups/[groupId]/stats/monthly-budget-card.tsx) — render spent, budget, remaining/overage, progress, and the over-budget highlight.
- [src/app/groups/[groupId]/stats/summary-stats.tsx](../../src/app/groups/[groupId]/stats/summary-stats.tsx) — optionally reuse shared card and metric presentation conventions for the budget card.
- [src/app/groups/[groupId]/stats/stats-range.ts](../../src/app/groups/[groupId]/stats/stats-range.ts) — derive the current local month key for the Stats request.
- [src/lib/totals.ts](../../src/lib/totals.ts) — add a helper that totals non-reimbursement expenses for an exact `YYYY-MM` month.
- [src/lib/monthly-budget.ts](../../src/lib/monthly-budget.ts) — calculate remaining amount, overage, and progress from the stored budget and monthly spending.
- [messages/en-US.json](../../messages/en-US.json) — add labels and over-budget text for the new Settings and Stats controls.
- [scripts/seed-demo.ts](../../scripts/seed-demo.ts) and [package.json](../../package.json) — provide the idempotent `npm run seed:demo` demo dataset.
- [src/lib/schemas.test.ts](../../src/lib/schemas.test.ts), [src/lib/totals.test.ts](../../src/lib/totals.test.ts), [src/lib/api.test.ts](../../src/lib/api.test.ts), [src/lib/monthly-budget.test.ts](../../src/lib/monthly-budget.test.ts), and [src/app/groups/[groupId]/stats/stats-range.test.ts](../../src/app/groups/[groupId]/stats/stats-range.test.ts) — cover budget validation, persistence, month totals, budget status, and local month boundaries.

## 3. Requirements

- **FR-01:** The group owner or an authorized current group editor can set or clear one monthly budget on the group Settings/Edit page.
  - **Given** a group has no budget, **When** the editor enters a positive amount in the group currency and saves, **Then** the budget is stored for the group and is shown as configured.
  - **Acceptance detail:** Re-entering the edit page shows the saved amount; clearing the field and saving stores `null`.

- **FR-02:** The budget amount must be expressed in the group's existing integer minor-unit format.
  - **Given** the editor enters a value, **When** it is submitted, **Then** it is validated as a positive integer minor-unit amount with the same ten-million-unit maximum used by expenses.
  - **Acceptance detail:** Zero, negative values, malformed values, fractional values, and values above the maximum are rejected without saving.

- **FR-03:** The Stats page shows spending for the current local calendar month against the configured monthly budget.
  - **Given** a group has a budget and expenses dated in the current month, **When** the Stats page loads, **Then** it shows spent, budget, remaining or overage, and a progress indicator.
  - **Acceptance detail:** Reimbursements are excluded exactly as they are in existing spending totals, and future or prior-month expense dates are not included.

- **FR-04:** The budget status is prominently highlighted when total spending is over budget.
  - **Given** current-month spending is greater than the configured budget, **When** the Stats budget card renders, **Then** it uses a destructive/red treatment for the card or badge and reports a positive over-budget amount.
  - **Acceptance detail:** Spending equal to the budget is not over budget; spending below the budget uses the normal neutral or primary treatment.

- **NFR-01:** The feature must preserve existing expense, group, and Stats behavior.
  - **Given** the code is built and the existing test suites run, **When** a group has no budget configured, **Then** existing expense calculations, group editing, and Stats page rendering continue to work unchanged.

- **Out of scope:** Per-month historical budgets, different budgets for participants or categories, notifications or recurring budget resets, forecast projections, rollover of unused budget, budget changes in a separate account system, and importing or exporting the budget.

## 4. Design

### Database

Add a nullable field to `Group`:

```prisma
monthlyBudgetAmount Int?
```

The value is stored in minor units, such as cents or paise, alongside `currency` and `currencyCode`. No separate monthly history model is needed because the one requested value applies to every month until changed. The migration generated with `npx prisma migrate dev --name chcoffer` is `20261208163345_chcoffer` under [prisma/migrations/](../../prisma/migrations/); it adds a nullable `INTEGER` column so every existing group remains valid.

### API

The existing `groups.create` and `groups.update` procedures will continue to be the mutation surface. `groupFormSchema` will include `monthlyBudgetAmount: z.union([z.literal('').transform(() => null), z.number().int().positive().max(10_000_000_00).transform...])` plus equivalent string-coercion behavior. The exact implementation should preserve the existing `inputCoercedToNumber` convention and return a number or `null`. `createGroup` writes the value, and `updateGroup` writes it along with name, information, currency, and participants.

No separate “set budget” procedure is needed. The changed `groups.stats.overview` input will add `month: z.string().regex(/^\d{4}-\d{2}$/).optional()`, with the UI always supplying its local `YYYY-MM` key. It will return `monthlyBudgetAmount: group?.monthlyBudgetAmount ?? null` and `monthlySpending: number` in minor units. `getGroupExpenses` remains the source of truth, with date filtering done in the existing UTC-date-safe helper style.

### UI

On the group create/edit form, add a “Monthly budget” card or field after currency. A numeric input should show the group currency symbol/code and support clearing to remove the budget. Keep the existing Save button and validation messages.

On Stats, add a full-width card immediately below the range selector and above existing Summary Stats:

```text
+----------------------------------------------------------+
| This month's budget                                      |
| [======== spend ========|---------- remaining ----------] |
| $1,250 spent / $2,000 budget                              |
| $750 remaining                        (or $250 over)     |
+----------------------------------------------------------+
```

When no budget is configured, show “No monthly budget set” and a link/label directing the user to group Edit Settings. If the configured amount is zero or no card data has loaded, show skeleton content rather than a false over-budget state. Over-budget state uses the existing destructive color and badge conventions.

### Sequence diagram

The sequence diagram will live at [design/final/sequence.puml](../../design/final/sequence.puml) and will cover the budget flow. The UI reads/writes through tRPC, and only tRPC plus Prisma touch PostgreSQL:

```plantuml
@startuml
actor User
participant "GroupForm\nsrc/components/group-form.tsx" as UI
participant "update procedure\nsrc/trpc/routers/groups/update.procedure.ts" as TRPC
participant "API helper\nsrc/lib/api.ts" as API
database PostgreSQL as DB

User -> UI : Enter monthly budget and Save
UI -> UI : Validate groupFormSchema
UI -> TRPC : groups.update({groupId, groupFormValues})
TRPC -> API : updateGroup(...)
API -> DB : UPDATE Group SET monthlyBudgetAmount
DB --> API : Updated group
API --> TRPC : Group
TRPC --> UI : success
UI -> UI : Invalidate groups/stats queries

User -> UI : Open Stats
UI -> TRPC : groups.stats.overview({groupId, month})
TRPC -> API : getGroup + getGroupExpenses
API -> DB : SELECT group and expenses
DB --> API : Group and expenses
TRPC -> TRPC : Filter month; exclude reimbursements
TRPC --> UI : {monthlyBudgetAmount, monthlySpending}
UI -> UI : Render budget card and highlight if over
@enduml
```

## Test results

| Requirement                                                                                 | Test                                                                           | Pass/fail |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------- |
| FR-01: Create, update, and clear a group budget                                             | `src/lib/api.test.ts`, `src/lib/schemas.test.ts`                               | PASS      |
| FR-02: Reject non-positive, fractional, malformed, and over-limit values                    | `src/lib/schemas.test.ts`                                                      | PASS      |
| FR-03: Sum the selected month only and exclude reimbursements; use the local calendar month | `src/lib/totals.test.ts`, `src/app/groups/[groupId]/stats/stats-range.test.ts` | PASS      |
| FR-04: Distinguish under/equal/over-budget states and report capped progress and overage    | `src/lib/monthly-budget.test.ts`                                               | PASS      |
| NFR-01: Preserve existing test and type correctness                                         | `npm test` (44 suites, 544 tests); `npm run check-types`                       | PASS      |
