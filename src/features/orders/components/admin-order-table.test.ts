import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { listOrdersForAdmin } from '@/features/orders/admin-queries'
import {
  AdminOrderTable,
  AdminOrderTableSkeleton,
  AdminOrderTableView,
} from '@/features/orders/components/admin-order-table'
import type { AdminOrderList } from '@/features/orders/admin-queries'
import type { OrderListFilter } from '@/features/orders/list-params'
import type { AdminOrderRow } from '@/features/orders/types'
import { formatDateTime } from '@/lib/format-date-time'
import { formatPrice } from '@/lib/format-price'

vi.mock('@/features/orders/admin-queries', () => ({ listOrdersForAdmin: vi.fn() }))

afterEach(() => {
  vi.clearAllMocks()
})

const AT = new Date('2026-11-26T17:30:00.000Z')
const PAID: AdminOrderRow = {
  id: 41,
  createdAt: AT,
  status: 'paid',
  refundReason: null,
  total: 398000,
  provider: 'fake',
  itemSummary: [{ name: 'Áo thun git push --force', quantity: 2 }],
  itemCount: 3,
}
const REFUND: AdminOrderRow = {
  ...PAID,
  id: 42,
  status: 'needs_refund',
  refundReason: 'out-of-stock',
  total: 199000,
  itemSummary: [{ name: 'Cốc 404', quantity: 1 }],
  itemCount: 1,
}
const PENDING: AdminOrderRow = { ...PAID, id: 43, status: 'pending', itemCount: 1 }
const CANCELLED: AdminOrderRow = { ...PAID, id: 44, status: 'cancelled', itemCount: 1 }

type ViewInput = { rows?: AdminOrderRow[]; total?: number; pageCount?: number; needsRefundCount?: number; status?: OrderListFilter; page?: number }
const render = ({ rows = [PAID, REFUND], total = rows.length, pageCount = 1, needsRefundCount = 0, status = 'all', page = 1 }: ViewInput = {}) =>
  renderToStaticMarkup(
    createElement(AdminOrderTableView, {
      list: { orders: rows, total, pageCount, needsRefundCount },
      params: { status, page },
    }),
  )
const textOf = (html: string): string => html.replace(/<[^>]*>/g, '')
const tableOf = (html: string): string => /<table[\s\S]*<\/table>/.exec(html)?.[0] ?? ''
const cardsOf = (html: string): string => /<ul aria-labelledby[\s\S]*?<\/ul>/.exec(html)?.[0] ?? ''
const rowOf = (html: string, id: number): string =>
  new RegExp(`<tr[^>]*>(?:(?!</tr>)[\\s\\S])*#${id}</th>[\\s\\S]*?</tr>`).exec(html)?.[0] ?? ''
const cardOf = (html: string, id: number): string =>
  new RegExp(`<li[^>]*>(?:(?!</li>)[\\s\\S])*#${id}</p>[\\s\\S]*?</li>`).exec(cardsOf(html))?.[0] ?? ''

describe('AdminOrderTableView', () => {
  const html = render()

  it('counts the orders in a status line', () => {
    expect(html).toContain('<p role="status" class="font-semibold">2 đơn</p>')
  })

  it('is a table from md and a list of cards under md: two blocks, one hidden by display:none', () => {
    expect(html).toMatch(/<div class="-mx-4 hidden md:block"><table aria-labelledby="admin-orders-heading" class="w-full border-separate border-spacing-0 text-left">/)
    expect(cardsOf(html)).toMatch(/^<ul aria-labelledby="admin-orders-heading" class="-mx-4 flex flex-col border-b border-border md:hidden">/)
  })

  it('has the six column headers', () => {
    const headers = [...tableOf(html).matchAll(/<th scope="col"[^>]*>([^<]*)<\/th>/g)].map((match) => match[1])
    expect(headers).toEqual(['Mã đơn', 'Thời gian', 'Sản phẩm', 'Tổng', 'Trạng thái', 'Nguồn'])
  })

  it('shows the id as the row header, the time in Vietnam, the total as money, and the source', () => {
    const row = rowOf(html, 41)
    expect(row).toMatch(/<th scope="row"[^>]*font-mono[^>]*>#41<\/th>/)
    expect(row).toContain(formatDateTime(AT))
    expect(formatDateTime(AT)).toBe('00:30 27/11/2026')
    expect(row).toContain(formatPrice(398000))
    expect(textOf(row)).toContain('Thử nghiệm')
    expect(row).not.toContain('<a ')
  })

  it('summarises items as "Tên × 2, +1 món"', () => {
    expect(textOf(rowOf(html, 41))).toContain('Áo thun git push --force × 2, +2 món')
    expect(textOf(rowOf(html, 42))).toContain('Cốc 404 × 1')
    expect(textOf(rowOf(html, 42))).not.toContain('món')
    expect(textOf(render({ rows: [{ ...PAID, itemCount: 2 }] }))).toContain('× 2, +1 món')
  })

  it('labels the four statuses with the fixed words', () => {
    const page = render({ rows: [PAID, REFUND, PENDING, CANCELLED] })
    for (const [id, label] of [[41, 'Đã thanh toán'], [42, 'Cần hoàn tiền'], [43, 'Chờ thanh toán'], [44, 'Đã huỷ']] as const) {
      expect(textOf(rowOf(page, id)), label).toContain(label)
      expect(textOf(cardOf(page, id)), label).toContain(label)
    }
  })

  it('labels fake orders "Thử nghiệm" in the table and the cards, without a badge', () => {
    expect(textOf(rowOf(html, 41))).toContain('Thử nghiệm')
    expect(cardOf(html, 41)).toMatch(/<span class="font-mono">[^<]*<\/span> · Thử nghiệm/)
    expect(rowOf(html, 41).match(/uppercase/g)).toHaveLength(1)
  })

  it('US-14: a needs_refund row carries a badge and the reason, not colour alone', () => {
    const row = rowOf(html, 42)
    // (1) the inverted badge, (2) the reason with its square, (3) the 4 px bar, (4) the muted background
    expect(row).toMatch(/<span class="[^"]*bg-foreground text-background[^"]*">Cần hoàn tiền<\/span>/)
    expect(row).toMatch(/<p class="[^"]*before:size-2[^"]*before:bg-foreground[^"]*">Hết hàng khi thanh toán<\/p>/)
    expect(row).toContain('border-l-foreground')
    expect(row).toMatch(/^<tr class="bg-surface-muted">/)
    const card = cardOf(html, 42)
    expect(card).toContain('border-l-foreground')
    expect(card).toContain('bg-surface-muted')
    expect(card).toContain('Hết hàng khi thanh toán')
    expect(card).toMatch(/bg-foreground text-background[^"]*">Cần hoàn tiền<\/span>/)
    expect(row).not.toContain('<a ')
    expect(card).not.toContain('<a ')
  })

  it('gives the other three statuses neither a reason, a bar nor a background', () => {
    const page = render({ rows: [PAID, PENDING, CANCELLED] })
    for (const id of [41, 43, 44]) {
      const row = rowOf(page, id)
      expect(row, String(id)).not.toContain('before:size-2')
      expect(row, String(id)).not.toContain('border-l-foreground')
      expect(row, String(id)).not.toContain('bg-surface-muted"')
      expect(row, String(id)).toContain('border-l-transparent')
      expect(row, String(id)).not.toContain('bg-foreground')
      const card = cardOf(page, id)
      expect(card, String(id)).not.toContain('border-l-foreground')
      expect(card, String(id)).toContain('border-l-transparent')
    }
  })

  it('names the reason for an amount mismatch', () => {
    const page = render({ rows: [{ ...REFUND, refundReason: 'amount-mismatch' }] })
    expect(textOf(page)).toContain('Số tiền không khớp')
    expect(textOf(page)).not.toContain('Hết hàng khi thanh toán')
  })

  it('has a card with the id for a screen reader, the time, the summary and the total', () => {
    const card = cardOf(html, 41)
    expect(card).toContain('<span class="sr-only">Mã đơn </span>#41')
    expect(card).toContain('<span class="sr-only">Tổng </span>' + formatPrice(398000))
    expect(textOf(card)).toContain('Áo thun git push --force × 2, +2 món')
    expect(card).toContain(formatDateTime(AT))
  })

  it('renders order text only through JSX', () => {
    const hostile = render({ rows: [{ ...PAID, itemSummary: [{ name: '<img src=x onerror=alert(1)>', quantity: 1 }], itemCount: 1 }] })
    expect(hostile).not.toContain('<img')
    expect(hostile).toContain('&lt;img')
  })
})

describe('the strip and the filter', () => {
  it('shows "N đơn cần hoàn tiền" as a link to the needs_refund filter while N > 0', () => {
    const page = render({ needsRefundCount: 3 })
    expect(page).toMatch(/<a [^>]*min-h-11[^>]*href="\/admin\/orders\?status=needs_refund">3 đơn cần hoàn tiền<\/a>/)
    expect(page).toContain('border-2 border-foreground')
    expect(page.indexOf('3 đơn cần hoàn tiền')).toBeLessThan(page.indexOf('<nav aria-label="Trạng thái"'))
  })

  it('hides the strip when N is 0 or the filter is already needs_refund', () => {
    expect(render({ needsRefundCount: 0 })).not.toContain('đơn cần hoàn tiền')
    expect(render({ needsRefundCount: 2, status: 'needs_refund', rows: [REFUND, REFUND] })).not.toContain('đơn cần hoàn tiền')
  })

  it('shows the filter before the count, and the count before the table', () => {
    const page = render()
    expect(page.indexOf('<nav aria-label="Trạng thái"')).toBeLessThan(page.indexOf('role="status"'))
    expect(page.indexOf('role="status"')).toBeLessThan(page.indexOf('<table'))
  })
})

describe('pagination', () => {
  it('shows it past one page, keeping the status and dropping page 1', () => {
    const page = render({ total: 120, pageCount: 3, page: 2, status: 'paid', rows: [PAID] })
    expect(page).toContain('<nav aria-label="Phân trang"')
    expect(page).toContain('href="/admin/orders?status=paid"')
    expect(page).toContain('href="/admin/orders?status=paid&amp;page=3"')
    expect(page).toMatch(/<a aria-current="page"[^>]*>2<\/a>/)
  })

  it('hides it on a single page', () => {
    expect(render()).not.toContain('Phân trang')
  })
})

describe('empty states', () => {
  it('no orders at all: its own message, no strip, no filter, no pagination', () => {
    const page = render({ rows: [], total: 0 })
    expect(textOf(page)).toContain('Chưa có đơn hàng.')
    expect(textOf(page)).toContain('Đơn hiện ở đây sau khi có người thanh toán.')
    expect(page).not.toContain('<table')
    expect(page).not.toContain('Phân trang')
    expect(page).not.toContain('đơn cần hoàn tiền')
    expect(page).not.toContain('Trạng thái"')
  })

  it('a filter with no result: message, "Xem tất cả đơn", and the strip and filter stay', () => {
    const page = render({ rows: [], total: 0, status: 'cancelled', needsRefundCount: 2 })
    expect(textOf(page)).toContain('Không có đơn ở trạng thái này.')
    expect(textOf(page)).toContain('Thử một trạng thái khác.')
    expect(page).toMatch(/<a [^>]*w-full md:w-auto[^>]*href="\/admin\/orders">Xem tất cả đơn<\/a>/)
    expect(page).toContain('2 đơn cần hoàn tiền')
    expect(page).toContain('<nav aria-label="Trạng thái"')
    expect(page).not.toContain('<table')
  })

  it('a page past the end has its own message and a link to page 1 that keeps the status', () => {
    const page = render({ rows: [], total: 51, pageCount: 2, page: 9, status: 'paid' })
    expect(textOf(page)).toContain('Không có đơn ở trang này.')
    expect(textOf(page)).toContain('Thử một trang khác.')
    expect(page).toMatch(/<a [^>]*href="\/admin\/orders\?status=paid">Về trang đầu<\/a>/)
    expect(textOf(page)).not.toContain('Không có đơn ở trạng thái này.')
    expect(page).not.toContain('<table')
    expect(page).not.toContain('Phân trang')
  })
})

describe('AdminOrderTable', () => {
  it('reads the list through listOrdersForAdmin with the parsed parameters', async () => {
    const list: AdminOrderList = { orders: [PAID], total: 1, pageCount: 1, needsRefundCount: 0 }
    vi.mocked(listOrdersForAdmin).mockResolvedValue(list)
    const element = await AdminOrderTable({ searchParams: Promise.resolve({ status: ['x', 'y'], page: '2' }) })
    expect(listOrdersForAdmin).toHaveBeenCalledWith({ status: 'all', page: 2 })
    expect(textOf(renderToStaticMarkup(element))).toContain('1 đơn')
  })

  it('does not catch a failed read: the error boundary of the admin area shows it', async () => {
    vi.mocked(listOrdersForAdmin).mockRejectedValue(new Error('admin: no session'))
    await expect(AdminOrderTable({ searchParams: Promise.resolve({}) })).rejects.toThrow('admin: no session')
  })
})

describe('AdminOrderTableSkeleton', () => {
  const html = renderToStaticMarkup(createElement(AdminOrderTableSkeleton))

  it('is busy, announces the loading, and has no data', () => {
    expect(html).toMatch(/^<div aria-busy="true" class="flex flex-col gap-6 md:gap-8"><p class="sr-only">Đang tải…<\/p>/)
    expect(html).not.toContain('<a ')
  })

  it('has five chips, five hidden table rows and four cards', () => {
    expect(html.match(/h-11 rounded-md/g)).toHaveLength(5)
    expect(tableOf(html)).toContain('aria-hidden="true"')
    expect(tableOf(html).match(/<tr>/g)).toHaveLength(6)
    expect(html).toMatch(/<ul aria-hidden="true"[^>]*md:hidden/)
    expect(html.match(/<li /g)).toHaveLength(4)
  })
})
