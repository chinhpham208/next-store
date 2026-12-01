import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from '@/components/ui/pagination'

const hrefFor = (page: number) => (page === 1 ? '/x?status=paid' : `/x?status=paid&page=${page}`)
const render = (page: number, pageCount: number, href = hrefFor) =>
  renderToStaticMarkup(createElement(Pagination, { page, pageCount, hrefFor: href }))

describe('Pagination', () => {
  it('renders nothing for one page or none', () => {
    expect(render(1, 1)).toBe('')
    expect(render(1, 0)).toBe('')
  })

  it('links every page through hrefFor and marks the current one', () => {
    const html = render(2, 3)
    expect(html).toContain('<nav aria-label="Phân trang"')
    expect(html).toContain('href="/x?status=paid"')
    expect(html).toContain('href="/x?status=paid&amp;page=3"')
    expect(html).toMatch(/aria-current="page"[^>]*>2<\/a>|<a [^>]*aria-current="page"[^>]*>2<\/a>/)
    expect(html.match(/aria-current="page"/g)).toHaveLength(1)
    expect(html).toContain('>Trang trước</a>')
    expect(html).toContain('>Trang sau</a>')
    expect(html).toContain('min-h-11 min-w-11')
  })

  it('shows the step at either end as a dashed span, not a link', () => {
    const first = render(1, 3)
    expect(first).toMatch(/<span aria-disabled="true" class="[^"]*border-dashed[^"]*">Trang trước<\/span>/)
    expect(first).toContain('>Trang sau</a>')
    const last = render(3, 3)
    expect(last).toMatch(/<span aria-disabled="true" class="[^"]*border-dashed[^"]*">Trang sau<\/span>/)
    expect(last).toContain('>Trang trước</a>')
  })

  it('only asks hrefFor for pages that exist', () => {
    const spy = vi.fn(hrefFor)
    render(1, 3, spy)
    render(3, 3, spy)
    const asked = new Set(spy.mock.calls.map(([page]) => page))
    expect([...asked].sort()).toEqual([1, 2, 3])
  })
})
