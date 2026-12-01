import 'server-only'
import { desc, eq, sql } from 'drizzle-orm'
import { dbQuery, orders } from '@/db'
import { hasAdminSession } from '@/features/admin'
import { ORDERS_PAGE_SIZE, type OrderListFilter } from '@/features/orders/list-params'
import { orderItemsSchema } from '@/features/orders/schema'
import type { AdminOrderRow } from '@/features/orders/types'

// Reads of the admin area for orders (ADR-0023, plan M6 Task 11): never cached, and each one checks the session
// itself, first (ADR-0018 "Sửa theo audit PR #106" H1). src/admin-session-checks.test.ts reads this file.

export type AdminOrderList = {
  orders: AdminOrderRow[]
  /** Orders matching the filter (all pages). */
  total: number
  /** At least 1, so an empty list is still "page 1 of 1". */
  pageCount: number
  /** Orders in `needs_refund`, whatever the filter: the strip and the filter label show it. */
  needsRefundCount: number
}

type ListInput = { status: OrderListFilter; page: number }

/**
 * One page of orders, newest first: `ORDER BY created_at DESC, id DESC`, plain `DESC` so it matches the index
 * `orders_created_at_idx` (DESC NULLS FIRST, the default of DESC in Postgres) and needs no sort (orders-schema.test.ts).
 * The counts and the page are read in one repeatable-read transaction, so the page, the total and the strip agree.
 * A page past the last is an empty list, not an error.
 */
export async function listOrdersForAdmin({ status, page }: ListInput): Promise<AdminOrderList> {
  if (!(await hasAdminSession())) throw new Error('admin: no session')
  const filter = status === 'all' ? undefined : eq(orders.status, status)
  const result = await dbQuery({
    name: 'orders.admin-list',
    transaction: async (tx) => {
      await tx.execute(sql`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`)
      // One scan counts both: the orders of the filter and, whatever the filter, those needing a refund.
      const [counts] = await tx
        .select({
          total: sql<number>`count(*) filter (where ${filter ?? sql`true`})`.mapWith(Number),
          needsRefund: sql<number>`count(*) filter (where ${eq(orders.status, 'needs_refund')})`.mapWith(Number),
        })
        .from(orders)
      const rows = await tx
        .select({
          id: orders.id,
          createdAt: orders.createdAt,
          status: orders.status,
          refundReason: orders.refundReason,
          total: orders.total,
          provider: orders.provider,
          items: orders.items,
        })
        .from(orders)
        .where(filter)
        .orderBy(desc(orders.createdAt), desc(orders.id))
        .limit(ORDERS_PAGE_SIZE)
        .offset((page - 1) * ORDERS_PAGE_SIZE)
      return { total: counts?.total ?? 0, needsRefundCount: counts?.needsRefund ?? 0, rows }
    },
  })
  return {
    orders: result.rows.map(toAdminRow),
    total: result.total,
    pageCount: Math.max(1, Math.ceil(result.total / ORDERS_PAGE_SIZE)),
    needsRefundCount: result.needsRefundCount,
  }
}

const toAdminRow = (row: {
  id: number
  createdAt: Date
  status: AdminOrderRow['status']
  refundReason: AdminOrderRow['refundReason']
  total: number
  provider: string
  items: unknown
}): AdminOrderRow => {
  const items = orderItemsSchema.safeParse(row.items)
  if (!items.success) throw new Error('orders: stored items are invalid')
  if (row.provider !== 'fake') throw new Error('orders: stored provider is unknown')
  const first = items.data[0]
  return {
    id: row.id,
    createdAt: row.createdAt,
    status: row.status,
    refundReason: row.refundReason,
    total: row.total,
    provider: row.provider,
    itemSummary: first === undefined ? [] : [{ name: first.name, quantity: first.quantity }],
    itemCount: items.data.length,
  }
}
