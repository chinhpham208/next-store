import Link from 'next/link'
import { cn } from '@/lib/cn'

// Generic since NS-145 (/admin/orders reuses it): the page and the link are the caller's, so this knows nothing of
// products or orders. The shop's markup and classes are unchanged.
export type PaginationProps = {
  /** The current page, 1..pageCount. */
  page: number
  pageCount: number
  /** The URL of a page: the caller keeps its own filters and drops `page` for page 1. */
  hrefFor: (page: number) => string
}

const ITEM_CLASS =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border-strong px-4 text-sm font-medium text-foreground'
const LINK_CLASS =
  'hover:bg-surface-muted aria-[current=page]:border-foreground aria-[current=page]:bg-foreground aria-[current=page]:font-semibold aria-[current=page]:text-background'
// A dashed border, not just a lighter colour, marks the step that is not available.
const DISABLED_CLASS = 'border-dashed border-border text-muted-foreground cursor-not-allowed'

type StepProps = { href: string; enabled: boolean; label: string }

// At either end the step is a <span>, not a link: a disabled link would still be focusable and announced.
const Step = ({ href, enabled, label }: StepProps) =>
  enabled ? (
    <Link href={href} className={cn(ITEM_CLASS, LINK_CLASS)}>
      {label}
    </Link>
  ) : (
    <span aria-disabled="true" className={cn(ITEM_CLASS, DISABLED_CLASS)}>
      {label}
    </span>
  )

// `page` is already clamped to 1..pageCount by the caller's query, so every link points at a page that exists.
// A step past either end gets no href computed for it: hrefFor is only called for pages 1..pageCount.
export const Pagination = ({ page, pageCount, hrefFor }: PaginationProps) => {
  if (pageCount <= 1) return null
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)

  return (
    <nav aria-label="Phân trang" className="pt-4 md:pt-8">
      <ul className="flex flex-wrap items-center justify-center gap-2">
        <li>
          <Step href={page > 1 ? hrefFor(page - 1) : ''} enabled={page > 1} label="Trang trước" />
        </li>
        {pages.map((item) => (
          <li key={item}>
            <Link
              href={hrefFor(item)}
              aria-current={item === page ? 'page' : undefined}
              className={cn(ITEM_CLASS, LINK_CLASS)}
            >
              {String(item)}
            </Link>
          </li>
        ))}
        <li>
          <Step href={page < pageCount ? hrefFor(page + 1) : ''} enabled={page < pageCount} label="Trang sau" />
        </li>
      </ul>
    </nav>
  )
}
