import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { orders } from '@/db'
import { db } from '@/db/client'
import { runMigrations } from '@/db/migrate'
import { listOrdersForAdmin } from '@/features/orders/admin-queries'
import { ORDERS_PAGE_SIZE } from '@/features/orders/list-params'
import type { OrderItem, OrderStatus } from '@/features/orders/types'

const session = vi.hoisted(() => ({ hasAdminSession: vi.fn<() => Promise<boolean>>() }))
vi.mock('@/features/admin', () => ({ hasAdminSession: session.hasAdminSession }))

// The real dbQuery on PGlite, wrapped only to see which queries run.
const calls = vi.hoisted(() => ({ names: [] as string[] }))
vi.mock('@/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/db')>()
  const dbQuery: typeof actual.dbQuery = (input) => {
    calls.names.push(input.name)
    return actual.dbQuery(input)
  }
  return { ...actual, dbQuery }
})

const MINUTE_MS = 60_000
const BASE = new Date('2026-11-26T03:00:00.000Z')
const minutesAgo = (minutes: number) => new Date(BASE.getTime() - minutes * MINUTE_MS)

const line = (name: string, quantity: number, price = 100_000): OrderItem => ({
  productId: 1,
  slug: 'ao-git-push-force',
  name,
  price,
  quantity,
  lineTotal: price * quantity,
})

type Seed = { status?: OrderStatus; createdAt: Date; items?: OrderItem[]; ref?: string }

const insertOrders = (seeds: Seed[]) =>
  db.insert(orders).values(
    seeds.map(({ status = 'paid', createdAt, items = [line('Áo thun', 2)], ref }) => ({
      items,
      total: items.reduce((sum, item) => sum + item.lineTotal, 0),
      status,
      refundReason: status === 'needs_refund' ? ('out-of-stock' as const) : null,
      provider: 'fake',
      paymentRef: ref ?? null,
      createdAt,
      updatedAt: createdAt,
    })),
  )

beforeAll(async () => {
  await runMigrations()
})

beforeEach(async () => {
  calls.names = []
  await db.delete(orders)
  session.hasAdminSession.mockResolvedValue(true)
})

describe('listOrdersForAdmin', () => {
  it('listOrdersForAdmin throws without a session before any query', async () => {
    session.hasAdminSession.mockResolvedValue(false)
    await expect(listOrdersForAdmin({ status: 'all', page: 1 })).rejects.toThrow('admin: no session')
    expect(calls.names).toEqual([])
  })

  it('US-14: returns orders newest first', async () => {
    await insertOrders([{ createdAt: minutesAgo(30) }, { createdAt: minutesAgo(10) }, { createdAt: minutesAgo(20) }])
    const result = await listOrdersForAdmin({ status: 'all', page: 1 })
    const times = result.orders.map((order) => order.createdAt.getTime())
    expect(times).toEqual([minutesAgo(10), minutesAgo(20), minutesAgo(30)].map((date) => date.getTime()))
    expect(result).toMatchObject({ total: 3, pageCount: 1, needsRefundCount: 0 })
    expect(calls.names).toEqual(['orders.admin-list'])
  })

  it('breaks a tie of created_at by the higher id first', async () => {
    await insertOrders([{ createdAt: minutesAgo(5) }, { createdAt: minutesAgo(5) }, { createdAt: minutesAgo(5) }])
    const ids = (await listOrdersForAdmin({ status: 'all', page: 1 })).orders.map((order) => order.id)
    expect(ids).toEqual([...ids].sort((a, b) => b - a))
  })

  it('shapes a row for the table: status, reason, total, provider, first line and the line count', async () => {
    await insertOrders([
      {
        status: 'needs_refund',
        createdAt: minutesAgo(1),
        items: [line('Áo thun', 2), line('Cốc', 1, 50_000), line('Mũ', 3, 20_000)],
      },
    ])
    const [row] = (await listOrdersForAdmin({ status: 'all', page: 1 })).orders
    expect(row).toMatchObject({
      status: 'needs_refund',
      refundReason: 'out-of-stock',
      total: 200_000 + 50_000 + 60_000,
      provider: 'fake',
      itemSummary: [{ name: 'Áo thun', quantity: 2 }],
      itemCount: 3,
    })
    expect(row?.createdAt).toBeInstanceOf(Date)
    expect(Object.keys(row ?? {}).sort()).toEqual(
      ['createdAt', 'id', 'itemCount', 'itemSummary', 'provider', 'refundReason', 'status', 'total'].sort(),
    )
  })

  it('US-14: filters by status', async () => {
    await insertOrders([
      { status: 'paid', createdAt: minutesAgo(5) },
      { status: 'pending', createdAt: minutesAgo(4) },
      { status: 'needs_refund', createdAt: minutesAgo(3) },
      { status: 'cancelled', createdAt: minutesAgo(2) },
      { status: 'paid', createdAt: minutesAgo(1) },
    ])
    const paid = await listOrdersForAdmin({ status: 'paid', page: 1 })
    expect(paid.orders.map((order) => order.status)).toEqual(['paid', 'paid'])
    expect(paid.total).toBe(2)
    const pending = await listOrdersForAdmin({ status: 'pending', page: 1 })
    expect(pending.orders).toHaveLength(1)
    expect(pending.total).toBe(1)
    const none = await listOrdersForAdmin({ status: 'all', page: 1 })
    expect(none.total).toBe(5)
  })

  it('returns at most 50 orders, newest first, and the page count', async () => {
    await insertOrders(Array.from({ length: 120 }, (_, index) => ({ createdAt: minutesAgo(index + 1) })))
    const first = await listOrdersForAdmin({ status: 'all', page: 1 })
    expect(first.orders).toHaveLength(ORDERS_PAGE_SIZE)
    expect(first).toMatchObject({ total: 120, pageCount: 3 })
    const second = await listOrdersForAdmin({ status: 'all', page: 2 })
    const third = await listOrdersForAdmin({ status: 'all', page: 3 })
    expect(second.orders).toHaveLength(50)
    expect(third.orders).toHaveLength(20)
    const all = [...first.orders, ...second.orders, ...third.orders].map((order) => order.createdAt.getTime())
    expect(all).toEqual([...all].sort((a, b) => b - a))
    expect(new Set([...first.orders, ...second.orders, ...third.orders].map((order) => order.id)).size).toBe(120)
  })

  it('counts needs_refund whatever the filter', async () => {
    await insertOrders([
      { status: 'needs_refund', createdAt: minutesAgo(3) },
      { status: 'needs_refund', createdAt: minutesAgo(2) },
      { status: 'paid', createdAt: minutesAgo(1) },
    ])
    for (const status of ['all', 'paid', 'pending', 'needs_refund', 'cancelled'] as const) {
      expect((await listOrdersForAdmin({ status, page: 1 })).needsRefundCount, status).toBe(2)
    }
  })

  it('a page past the end is empty', async () => {
    await insertOrders(Array.from({ length: 51 }, (_, index) => ({ createdAt: minutesAgo(index + 1) })))
    const past = await listOrdersForAdmin({ status: 'all', page: 3 })
    expect(past.orders).toEqual([])
    expect(past).toMatchObject({ total: 51, pageCount: 2 })
    const far = await listOrdersForAdmin({ status: 'all', page: 10_000 })
    expect(far.orders).toEqual([])
  })

  it('an empty table has no orders and a page count of 1', async () => {
    expect(await listOrdersForAdmin({ status: 'all', page: 1 })).toEqual({
      orders: [],
      total: 0,
      pageCount: 1,
      needsRefundCount: 0,
    })
  })

  it('runs the counts and the page in one dbQuery', async () => {
    await insertOrders([{ createdAt: minutesAgo(1) }])
    await listOrdersForAdmin({ status: 'paid', page: 1 })
    expect(calls.names).toEqual(['orders.admin-list'])
  })

  it('throws a fixed message when the stored items are invalid', async () => {
    await insertOrders([{ createdAt: minutesAgo(1), items: [{ productId: 'x', lineTotal: 1 } as unknown as OrderItem] }])
    await expect(listOrdersForAdmin({ status: 'all', page: 1 })).rejects.toThrow('orders: stored items are invalid')
  })
})
