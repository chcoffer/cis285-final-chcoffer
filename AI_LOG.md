# AI Architecture and Data Model Log

## Architecture diagram

Source: [`design/final/architecture.puml`](./design/final/architecture.puml)

This diagram shows the application's runtime layers. Next.js pages in `src/app/` render shared components from `src/components/` and use the React tRPC client in `src/trpc/client.tsx`. That client calls the Next.js tRPC route, which dispatches requests through the routers in `src/trpc/routers/`. Procedures share validation and business logic from `src/lib/schemas.ts` and `src/lib/api.ts`; the Prisma adapter in `src/lib/prisma.ts` connects the application to Prisma and then PostgreSQL.

```plantuml
@startuml
title Existing System Architecture

package "Browser" {
  component "Next.js Pages\n(src/app)" as Pages
  component "Shared React Components\n(src/components)" as Components
  component "tRPC React Client\n(src/trpc/client.tsx)" as TrpcClient
}

package "Next.js Server" {
  component "tRPC HTTP Route\n(src/app/api/trpc/[trpc]/route.ts)" as TrpcRoute
  package "tRPC API Layer\n(src/trpc/routers)" {
    component "App Router\n(_app.ts)" as AppRouter
    component "Groups Router\n(groups/index.ts)" as GroupsRouter
    component "Expense Procedures\n(groups/expenses/*.procedure.ts)" as ExpenseProcedures
  }
  package "Shared Logic\n(src/lib)" {
    component "Validation Schemas\n(schemas.ts)" as Schemas
    component "Business API\n(api.ts)" as Api
    component "Prisma Adapter\n(prisma.ts)" as PrismaAdapter
  }
}

package "Database" {
  component "Prisma ORM\n(prisma/schema.prisma)" as Prisma
  database "PostgreSQL" as Postgres
}

Pages --> Components : renders
Pages --> TrpcClient : queries / mutations
Components --> TrpcClient : form actions
TrpcClient --> TrpcRoute : HTTP /api/trpc
TrpcRoute --> AppRouter : dispatches
AppRouter --> GroupsRouter : groups.*
GroupsRouter --> ExpenseProcedures : expenses.*
ExpenseProcedures --> Schemas : validates input
ExpenseProcedures --> Api : calls createExpense(...)
Api --> PrismaAdapter : uses prisma
PrismaAdapter --> Prisma : PrismaPg client
Prisma --> Postgres : SQL
@enduml
```

## Data-model diagram

Source: [`design/final/data-model.puml`](./design/final/data-model.puml)

This diagram mirrors the models and enums declared in `prisma/schema.prisma`. `Group` owns participants, expenses, and activities; `Expense` connects to its payer, split rows, category, optional documents and recurring link. `ExpensePaidFor` is the join model for participant shares, while `RecurringExpenseLink` tracks the current frame of a recurring expense. The three enums define split methods, recurrence rules, and activity event types.

```plantuml
@startuml
title Existing Prisma Data Model

enum SplitMode {
  EVENLY
  BY_SHARES
  BY_PERCENTAGE
  BY_AMOUNT
}

enum RecurrenceRule {
  NONE
  DAILY
  WEEKLY
  MONTHLY
  YEARLY
}

enum ActivityType {
  UPDATE_GROUP
  CREATE_EXPENSE
  UPDATE_EXPENSE
  DELETE_EXPENSE
  SCHEDULE_GROUP_DELETION
  RESTORE_GROUP
}

class Group {
  id: String
  name: String
  information: String?
  currency: String
  currencyCode: String?
  createdAt: DateTime
  deleteAt: DateTime?
}

class Participant {
  id: String
  name: String
  groupId: String
}

class Category {
  id: Int
  grouping: String
  name: String
}

class Expense {
  id: String
  expenseDate: DateTime
  title: String
  categoryId: Int
  amount: Int
  originalAmount: Int?
  originalCurrency: String?
  conversionRate: Decimal?
  paidById: String
  groupId: String
  isReimbursement: Boolean
  splitMode: SplitMode
  createdAt: DateTime
  notes: String?
  recurrenceRule: RecurrenceRule?
  recurringExpenseLinkId: String?
}

class ExpensePaidFor {
  expenseId: String
  participantId: String
  shares: Int
}

class ExpenseDocument {
  id: String
  url: String
  width: Int
  height: Int
  expenseId: String?
}

class RecurringExpenseLink {
  id: String
  groupId: String
  currentFrameExpenseId: String
  nextExpenseCreatedAt: DateTime?
  nextExpenseDate: DateTime
  anchorDay: Int?
}

class Activity {
  id: String
  groupId: String
  time: DateTime
  activityType: ActivityType
  participantId: String?
  expenseId: String?
  data: String?
}

Group "1" -- "0..*" Participant : has
Group "1" -- "0..*" Expense : has
Group "1" -- "0..*" Activity : has
Participant "1" -- "0..*" Expense : pays
Participant "1" -- "0..*" ExpensePaidFor : appears in
Expense "1" -- "0..*" ExpensePaidFor : splits among
Category "1" -- "0..*" Expense : categorizes
Expense "1" -- "0..*" ExpenseDocument : has
Expense "1" -- "0..1" RecurringExpenseLink : starts
RecurringExpenseLink "1" -- "1" Expense : links current frame
Expense --> SplitMode
Expense --> RecurrenceRule
Activity --> ActivityType
@enduml
```

## Trace: adding an expense

1. The create page at `src/app/groups/[groupId]/expenses/create/page.tsx` renders `CreateExpenseForm`.
2. `CreateExpenseForm` in `src/app/groups/[groupId]/expenses/create-expense-form.tsx` loads the group and categories through tRPC and passes the form state to `ExpenseForm`.
3. `ExpenseForm` in `src/app/groups/[groupId]/expenses/expense-form.tsx` uses React Hook Form with `expenseFormSchema` from `src/lib/schemas.ts`. Its `zodResolver` validates title, amount, payer, participants, split totals, documents, recurrence, and other expense fields both before submission and as the form changes.
4. Submission calls `trpc.groups.expenses.create.useMutation()` in `CreateExpenseForm`, with the group ID, validated form values, active participant ID, and pre-minted expense ID. The tRPC React client sends this through `/api/trpc` via `src/app/api/trpc/[trpc]/route.ts`.
5. The app router in `src/trpc/routers/_app.ts` dispatches to `groupsRouter`; `src/trpc/routers/groups/index.ts` reaches `groupExpensesRouter`, and `src/trpc/routers/groups/expenses/index.ts` selects `createGroupExpenseProcedure`.
6. [`src/trpc/routers/groups/expenses/create.procedure.ts`](./src/trpc/routers/groups/expenses/create.procedure.ts) validates the outer input with Zod and reapplies `expenseFormSchema`, then calls `createExpense(...)` in `src/lib/api.ts`.
7. `createExpense` checks that the group and payer/participants exist, writes a `CREATE_EXPENSE` row through `logActivity`, creates optional recurring-link data, and calls `prisma.expense.create(...)`. The nested payload creates `ExpensePaidFor` rows and any `ExpenseDocument` rows. `src/lib/prisma.ts` supplies the Prisma client and PostgreSQL adapter, and `prisma/schema.prisma` maps those operations to the PostgreSQL tables.

## Rendering

The source `.puml` files are available for rendering with any PlantUML renderer. An automated renderer was not available in this workspace, so no PNG or SVG rendering could be generated locally.
