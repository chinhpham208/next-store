import { z } from 'zod'

// The parameters of /admin/orders (plan M6 Task 11, US-14). Imports nothing but zod, so the page and the tests can
// read it without the database. The status list repeats OrderStatus (types.ts compares it with the database enum).
export const ORDERS_PAGE_SIZE = 50

const ORDER_LIST_STATUSES = ['all', 'pending', 'paid', 'needs_refund', 'cancelled'] as const
export type OrderListFilter = (typeof ORDER_LIST_STATUSES)[number]

export type OrderListParams = { status: OrderListFilter; page: number }

const DEFAULT_PARAMS: OrderListParams = { status: 'all', page: 1 }
// 1 to 10000, no sign, no leading zero, no fraction: anything else is page 1 (as US-03).
const PAGE_PATTERN = /^([1-9]\d{0,3}|10000)$/

// A repeated parameter (array) or a non-string fails the string check and takes the field's default.
const paramsSchema = z.object({
  status: z.enum(ORDER_LIST_STATUSES).catch(DEFAULT_PARAMS.status),
  page: z.string().regex(PAGE_PATTERN).transform(Number).catch(DEFAULT_PARAMS.page),
})

const KEYS = ['status', 'page'] as const

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// Only own data properties are kept (a polluted prototype never shows up). Every key goes through `in`, and a kept
// value is read with raw[key]: Next.js's searchParams Proxy tracks reads through its get / has traps only.
const pickOwnValues = (raw: Record<string, unknown>): Record<string, unknown> => {
  const picked: Record<string, unknown> = Object.create(null)
  for (const key of KEYS) {
    if (!(key in raw)) continue
    const descriptor = Object.getOwnPropertyDescriptor(raw, key)
    if (descriptor && 'value' in descriptor) picked[key] = raw[key]
  }
  return picked
}

export const parseOrderListParams = (searchParams: unknown): OrderListParams => {
  // A hostile or revoked Proxy throws even from `in`: URL input never becomes a 500.
  try {
    if (!isRecord(searchParams)) return { ...DEFAULT_PARAMS }
    return paramsSchema.parse(pickOwnValues(searchParams))
  } catch {
    return { ...DEFAULT_PARAMS }
  }
}

/**
 * The URL of a page of the list: `status` only when it is not `all`, `page` only past the first, so every link is the
 * shortest one that `parseOrderListParams` reads back as the same view.
 */
export const buildOrdersHref = ({ status, page }: { status: OrderListFilter; page: number }): string => {
  const params = new URLSearchParams()
  if (status !== 'all') params.set('status', status)
  if (page > 1) params.set('page', String(page))
  const query = params.toString()
  return query === '' ? '/admin/orders' : `/admin/orders?${query}`
}
