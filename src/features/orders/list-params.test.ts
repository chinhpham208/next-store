import { describe, expect, it } from 'vitest'
import { buildOrdersHref, ORDERS_PAGE_SIZE, parseOrderListParams } from '@/features/orders/list-params'

describe('parseOrderListParams', () => {
  it('shows 50 orders a page', () => {
    expect(ORDERS_PAGE_SIZE).toBe(50)
  })

  it('reads a known status and a page', () => {
    expect(parseOrderListParams({ status: 'needs_refund', page: '3' })).toEqual({ status: 'needs_refund', page: 3 })
    for (const status of ['pending', 'paid', 'cancelled'] as const) {
      expect(parseOrderListParams({ status })).toEqual({ status, page: 1 })
    }
    expect(parseOrderListParams({ page: '10000' })).toEqual({ status: 'all', page: 10000 })
  })

  it('parseOrderListParams falls back to all statuses and page 1', () => {
    const fallback = { status: 'all', page: 1 }
    expect(parseOrderListParams({ status: 'xyz' })).toEqual(fallback)
    expect(parseOrderListParams({ status: "paid' OR 1=1 --" })).toEqual(fallback)
    expect(parseOrderListParams({ status: 'all' })).toEqual(fallback)
    expect(parseOrderListParams({ status: 'PAID' })).toEqual(fallback)
    for (const page of ['abc', '0', '-1', '1.5', '01', ' 2', '10001', '99999999999999999999', '', '1e2']) {
      expect(parseOrderListParams({ page })).toEqual(fallback)
    }
    expect(parseOrderListParams({ status: ['paid', 'pending'], page: ['2', '3'] })).toEqual(fallback)
    expect(parseOrderListParams({ status: 5, page: 2 })).toEqual(fallback)
    expect(parseOrderListParams(undefined)).toEqual(fallback)
    expect(parseOrderListParams(null)).toEqual(fallback)
    expect(parseOrderListParams('status=paid')).toEqual(fallback)
    expect(parseOrderListParams([])).toEqual(fallback)
  })

  it('ignores inherited and unknown keys, and survives a hostile object', () => {
    expect(parseOrderListParams({ sort: 'asc', limit: '5' })).toEqual({ status: 'all', page: 1 })
    const inherited = Object.create({ status: 'paid', page: '4' }) as unknown
    expect(parseOrderListParams(inherited)).toEqual({ status: 'all', page: 1 })
    const hostile = new Proxy({}, { get: () => { throw new Error('boom') }, has: () => { throw new Error('boom') } })
    expect(parseOrderListParams(hostile)).toEqual({ status: 'all', page: 1 })
  })
})

describe('buildOrdersHref', () => {
  it('keeps the status, drops page 1 and writes the shortest link', () => {
    expect(buildOrdersHref({ status: 'all', page: 1 })).toBe('/admin/orders')
    expect(buildOrdersHref({ status: 'needs_refund', page: 1 })).toBe('/admin/orders?status=needs_refund')
    expect(buildOrdersHref({ status: 'paid', page: 3 })).toBe('/admin/orders?status=paid&page=3')
    expect(buildOrdersHref({ status: 'all', page: 2 })).toBe('/admin/orders?page=2')
  })

  it('round-trips through parseOrderListParams', () => {
    for (const status of ['all', 'pending', 'paid', 'needs_refund', 'cancelled'] as const) {
      for (const page of [1, 2, 10000]) {
        const url = new URL(buildOrdersHref({ status, page }), 'http://x')
        expect(parseOrderListParams(Object.fromEntries(url.searchParams))).toEqual({ status, page })
      }
    }
  })
})
