import type { Role } from '@prisma/client'

/**
 * What a trade plan covers, in the words used on the plans page, the
 * subscription page and the "choose a plan" screen. One list, so none of
 * them can promise something the others leave out.
 */
export const TRADE_PLAN_INCLUDES: Array<{ label: string; roles?: Role[]; company?: boolean }> = [
  { label: 'Customer requests and instant quotes', roles: ['TECHNICIAN', 'SUPPLIER'] },
  { label: 'Calendar, visits and your team', roles: ['TECHNICIAN', 'SUPPLIER'] },
  { label: 'Jobs and customer history', roles: ['TECHNICIAN', 'SUPPLIER'] },
  { label: 'Invoices with your own logo', roles: ['TECHNICIAN', 'SUPPLIER'] },
  { label: 'Stock and reports', roles: ['TECHNICIAN', 'SUPPLIER'] },
  { label: 'Quoting on the job board', roles: ['TECHNICIAN'] },
  { label: 'Your trade profile', roles: ['TECHNICIAN'] },
  { label: 'Selling on the marketplace' },
  { label: 'Inspections and equipment records, for company accounts', roles: ['TECHNICIAN'], company: true },
  { label: 'Keeping your catalogue up to date', roles: ['MANUFACTURER'] },
]

/** What the trade plan gives this kind of account. No role: everything, for someone still looking. */
export function tradePlanIncludes(role: Role | null, inCompany: boolean): string[] {
  return TRADE_PLAN_INCLUDES.filter((item) => (!item.roles || !role || item.roles.includes(role)) && (!item.company || inCompany)).map((item) => item.label)
}
