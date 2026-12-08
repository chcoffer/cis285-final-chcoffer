'use client'

import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Currency } from '@/lib/currency'
import { getMonthlyBudgetStatus } from '@/lib/monthly-budget'
import { formatCurrency } from '@/lib/utils'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'

type Props = {
  groupId: string
  monthlyBudgetAmount?: number | null
  monthlySpending?: number
  currency?: Currency
}

export function MonthlyBudgetCard({
  groupId,
  monthlyBudgetAmount,
  monthlySpending,
  currency,
}: Props) {
  const t = useTranslations('Stats.MonthlyBudget')
  const locale = useLocale()

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {!currency || monthlyBudgetAmount === undefined ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-full" />
          </div>
        ) : monthlyBudgetAmount === null ? (
          <p className="text-sm text-muted-foreground">
            {t('notConfigured')}{' '}
            <Link
              className="underline underline-offset-4"
              href={`/groups/${groupId}/edit`}
            >
              {t('editSettings')}
            </Link>
          </p>
        ) : monthlyBudgetAmount <= 0 ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-full" />
          </div>
        ) : monthlySpending === undefined ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-full" />
          </div>
        ) : (
          <BudgetStatus
            budget={monthlyBudgetAmount}
            spending={monthlySpending}
            currency={currency}
            locale={locale}
            t={t}
          />
        )}
      </CardContent>
    </Card>
  )
}

function BudgetStatus({
  budget,
  spending,
  currency,
  locale,
  t,
}: {
  budget: number
  spending: number
  currency: Currency
  locale: string
  t: ReturnType<typeof useTranslations<'Stats.MonthlyBudget'>>
}) {
  const status = getMonthlyBudgetStatus(budget, spending)
  const format = (amount: number) => formatCurrency(currency, amount, locale)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p>
          {t('spentOfBudget', {
            spent: format(spending),
            budget: format(budget),
          })}
        </p>
        {status.overBudget && (
          <Badge variant="destructive">{t('overBudget')}</Badge>
        )}
      </div>
      <div
        className="h-3 overflow-hidden rounded-full bg-secondary"
        role="progressbar"
        aria-label={t('title')}
        aria-valuemin={0}
        aria-valuemax={budget}
        aria-valuenow={status.progressAmount}
      >
        <div
          className={`h-full rounded-full ${
            status.overBudget ? 'bg-destructive' : 'bg-primary'
          }`}
          style={{ width: `${status.progressPercent}%` }}
        />
      </div>
      <p
        className={
          status.overBudget ? 'font-medium text-destructive' : 'text-sm'
        }
      >
        {status.overBudget
          ? t('overBy', { amount: format(status.overage) })
          : t('remaining', { amount: format(status.remaining) })}
      </p>
    </div>
  )
}
