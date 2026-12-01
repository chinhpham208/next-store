import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { OrderStatusFilter } from '@/features/orders/components/order-status-filter'
import type { OrderListFilter } from '@/features/orders/list-params'

const render = (status: OrderListFilter, needsRefundCount = 0) =>
  renderToStaticMarkup(createElement(OrderStatusFilter, { status, needsRefundCount }))
const links = (html: string) =>
  [...html.matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)].map((match) => ({
    href: /href="([^"]*)"/.exec(match[1] ?? '')?.[1],
    current: /aria-current="true"/.test(match[1] ?? ''),
    text: match[2],
  }))

describe('OrderStatusFilter', () => {
  it('is a labelled nav of links in the designed order, each at least 44 px high', () => {
    const html = render('all', 7)
    expect(html).toMatch(/^<nav aria-label="Trạng thái" class="flex flex-col gap-2"><span aria-hidden="true" class="text-sm font-medium">Trạng thái<\/span><ul class="flex flex-wrap gap-2">/)
    expect(links(html).map((link) => [link.text, link.href])).toEqual([
      ['Tất cả', '/admin/orders'],
      ['Cần hoàn tiền (7)', '/admin/orders?status=needs_refund'],
      ['Đã thanh toán', '/admin/orders?status=paid'],
      ['Chờ thanh toán', '/admin/orders?status=pending'],
      ['Đã huỷ', '/admin/orders?status=cancelled'],
    ])
    expect(html.match(/min-h-11/g)).toHaveLength(5)
  })

  it('always shows the count of needs_refund, zero included', () => {
    expect(links(render('all', 0)).map((link) => link.text)).toContain('Cần hoàn tiền (0)')
  })

  it('marks the chosen status with aria-current and no other', () => {
    for (const [status, text] of [
      ['all', 'Tất cả'],
      ['needs_refund', 'Cần hoàn tiền (1)'],
      ['paid', 'Đã thanh toán'],
      ['pending', 'Chờ thanh toán'],
      ['cancelled', 'Đã huỷ'],
    ] as const) {
      const current = links(render(status, 1)).filter((link) => link.current)
      expect(current.map((link) => link.text), status).toEqual([text])
    }
  })

  it('does not rest on colour: the chosen one is inverted, bold and has a square', () => {
    const html = render('paid')
    expect(html).toContain('aria-[current=true]:bg-foreground')
    expect(html).toContain('aria-[current=true]:font-semibold')
    expect(html).toContain('aria-[current=true]:before:size-2')
  })

  it('drops page: every link points at page 1 of its status', () => {
    expect(links(render('paid')).every((link) => !(link.href ?? '').includes('page'))).toBe(true)
  })
})
