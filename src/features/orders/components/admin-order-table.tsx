import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { CursorBlock } from '@/components/ui/cursor-block'
import { Pagination } from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/skeleton'
import { listOrdersForAdmin, type AdminOrderList } from '@/features/orders/admin-queries'
import { OrderStatusFilter } from '@/features/orders/components/order-status-filter'
import { ORDER_STATUS_LABELS, PROVIDER_LABELS, REFUND_REASON_LABELS } from '@/features/orders/labels'
import { buildOrdersHref, parseOrderListParams, type OrderListParams } from '@/features/orders/list-params'
import type { AdminOrderRow } from '@/features/orders/types'
import { cn } from '@/lib/cn'
import { formatDateTime } from '@/lib/format-date-time'
import { formatPrice } from '@/lib/format-price'

// /admin/orders (US-14, ADR-0023, design-system "Component M6"). View only: no link, button or form on a row. A table
// from md and a list of cards under md, as for the products: two DOM blocks, the hidden one under display:none, so the
// accessibility tree and the E2E see one line per order. A needs_refund order is told apart without colour: the
// inverted badge, the reason with its square, a 4 px bar and the muted background (Gate 2 decision 3). The h1 the
// table is labelled by is the page's.

const HEADING_ID = 'admin-orders-heading'
const NEEDS_REFUND_HREF = buildOrdersHref({ status: 'needs_refund', page: 1 })

const HEAD = 'whitespace-nowrap border-b border-border-strong pb-3 pl-8 text-sm font-medium text-muted-foreground'
const HEAD_FIRST = 'whitespace-nowrap border-b border-l-4 border-border-strong border-l-transparent pb-3 pl-3 text-sm font-medium text-muted-foreground'
const CELL = 'border-b border-border py-4 pl-8 align-top'

const isRefund = (row: AdminOrderRow) => row.status === 'needs_refund'

// One template string: "{name} × {quantity}" would stream as several text nodes split by comments.
const summaryOf = (row: AdminOrderRow): string => {
  const [first] = row.itemSummary
  if (first === undefined) return ''
  const rest = row.itemCount - row.itemSummary.length
  return rest > 0 ? `${first.name} × ${first.quantity}, +${rest} món` : `${first.name} × ${first.quantity}`
}

const StatusBadge = ({ row }: { row: AdminOrderRow }) => (
  <Badge variant={isRefund(row) ? 'attention' : 'neutral'}>{ORDER_STATUS_LABELS[row.status]}</Badge>
)

const RefundReason = ({ row, className }: { row: AdminOrderRow; className?: string }) =>
  row.refundReason === null ? null : (
    <p className={cn('flex items-center gap-2 text-sm font-medium before:size-2 before:shrink-0 before:bg-foreground', className)}>
      {REFUND_REASON_LABELS[row.refundReason]}
    </p>
  )

const OrderTableRow = ({ row }: { row: AdminOrderRow }) => (
  <tr className={isRefund(row) ? 'bg-surface-muted' : undefined}>
    <th
      scope="row"
      className={cn(
        CELL,
        'border-l-4 pl-3 text-left font-mono font-semibold text-foreground',
        isRefund(row) ? 'border-l-foreground' : 'border-l-transparent',
      )}
    >
      {`#${row.id}`}
    </th>
    <td className={cn(CELL, 'font-mono text-sm whitespace-nowrap')}>{formatDateTime(row.createdAt)}</td>
    <td className={CELL}>
      <p className="text-pretty break-words">{summaryOf(row)}</p>
    </td>
    <td className={cn(CELL, 'text-right font-mono font-medium whitespace-nowrap')}>{formatPrice(row.total)}</td>
    <td className={CELL}>
      <div className="flex flex-col items-start gap-1">
        <StatusBadge row={row} />
        <RefundReason row={row} className="whitespace-nowrap" />
      </div>
    </td>
    <td className={cn(CELL, 'pr-4 whitespace-nowrap')}>{PROVIDER_LABELS[row.provider]}</td>
  </tr>
)

const OrderCard = ({ row }: { row: AdminOrderRow }) => (
  <li
    className={cn(
      'flex flex-col gap-1 border-t border-l-4 border-border py-4 pr-4 pl-3',
      isRefund(row) ? 'border-l-foreground bg-surface-muted' : 'border-l-transparent',
    )}
  >
    <div className="flex items-center justify-between gap-4">
      <p className="font-mono font-semibold">
        <span className="sr-only">Mã đơn </span>
        {`#${row.id}`}
      </p>
      <StatusBadge row={row} />
    </div>
    <RefundReason row={row} />
    <p className="text-sm text-muted-foreground">
      <span className="font-mono">{formatDateTime(row.createdAt)}</span>
      {` · ${PROVIDER_LABELS[row.provider]}`}
    </p>
    <p className="text-pretty break-words">{summaryOf(row)}</p>
    <p className="font-mono font-medium">
      <span className="sr-only">Tổng </span>
      {formatPrice(row.total)}
    </p>
  </li>
)

const RefundStrip = ({ count }: { count: number }) => (
  <div className="flex min-h-12 items-center gap-3 rounded-md border-2 border-foreground px-4 before:size-2 before:shrink-0 before:bg-foreground">
    <Link
      href={NEEDS_REFUND_HREF}
      className="inline-flex min-h-11 items-center font-semibold text-link underline underline-offset-4 hover:decoration-2"
    >
      {`${count} đơn cần hoàn tiền`}
    </Link>
  </div>
)

type EmptyProps = { title: string; hint: string; action?: { href: string; label: string } }

// The action is a Button-styled link, not a text link: link colour on surface-muted is below 4.5:1.
const EmptyState = ({ title, hint, action }: EmptyProps) => (
  <div className="flex flex-col items-start gap-4 rounded-md bg-surface-muted px-6 py-10 md:p-16">
    <CursorBlock className="size-8" />
    <p className="text-xl font-semibold md:text-2xl">{title}</p>
    <p className="text-muted-foreground">{hint}</p>
    {action === undefined ? null : (
      <Link href={action.href} className={buttonVariants({ variant: 'secondary', className: 'w-full md:w-auto' })}>
        {action.label}
      </Link>
    )}
  </div>
)

export type AdminOrderTableViewProps = { list: AdminOrderList; params: OrderListParams }

/**
 * Pure presentation. Every link is built from `params` (what the parser accepted), never from the raw URL. A page past
 * the end has orders = [] with total > 0: its own message, so it is not told apart from "none in this status".
 */
export const AdminOrderTableView = ({ list, params }: AdminOrderTableViewProps) => {
  const { orders, total, pageCount, needsRefundCount } = list
  const { status, page } = params

  if (total === 0 && status === 'all') {
    return <EmptyState title="Chưa có đơn hàng." hint="Đơn hiện ở đây sau khi có người thanh toán." />
  }

  return (
    <>
      {needsRefundCount > 0 && status !== 'needs_refund' && <RefundStrip count={needsRefundCount} />}
      <OrderStatusFilter status={status} needsRefundCount={needsRefundCount} />
      <p role="status" className="font-semibold">{`${total} đơn`}</p>
      {total === 0 ? (
        <EmptyState
          title="Không có đơn ở trạng thái này."
          hint="Thử một trạng thái khác."
          action={{ href: buildOrdersHref({ status: 'all', page: 1 }), label: 'Xem tất cả đơn' }}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          title="Không có đơn ở trang này."
          hint="Thử một trang khác."
          action={{ href: buildOrdersHref({ status, page: 1 }), label: 'Về trang đầu' }}
        />
      ) : (
        <>
          <div className="-mx-4 hidden md:block">
            <table aria-labelledby={HEADING_ID} className="w-full border-separate border-spacing-0 text-left">
              <thead>
                <tr>
                  <th scope="col" className={HEAD_FIRST}>
                    Mã đơn
                  </th>
                  <th scope="col" className={HEAD}>
                    Thời gian
                  </th>
                  <th scope="col" className={cn(HEAD, 'w-full')}>
                    Sản phẩm
                  </th>
                  <th scope="col" className={cn(HEAD, 'text-right')}>
                    Tổng
                  </th>
                  <th scope="col" className={HEAD}>
                    Trạng thái
                  </th>
                  <th scope="col" className={cn(HEAD, 'pr-4')}>
                    Nguồn
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((row) => (
                  <OrderTableRow key={row.id} row={row} />
                ))}
              </tbody>
            </table>
          </div>
          <ul aria-labelledby={HEADING_ID} className="-mx-4 flex flex-col border-b border-border md:hidden">
            {orders.map((row) => (
              <OrderCard key={row.id} row={row} />
            ))}
          </ul>
          <Pagination page={page} pageCount={pageCount} hrefFor={(target) => buildOrdersHref({ status, page: target })} />
        </>
      )}
    </>
  )
}

export type AdminOrderTableProps = { searchParams: Promise<Record<string, string | string[] | undefined>> }

// Runs inside the page's <Suspense>: awaiting searchParams makes this subtree request-time while the h1 stays in the
// shell. parseOrderListParams is the only reader of the raw params; the read checks the session itself (ADR-0018).
export const AdminOrderTable = async ({ searchParams }: AdminOrderTableProps) => {
  const params = parseOrderListParams(await searchParams)
  return <AdminOrderTableView list={await listOrdersForAdmin(params)} params={params} />
}

const SKELETON_ROWS = [
  ['w-14', 'w-32', 'w-7/10', 'w-24', 'w-32', 'w-20'],
  ['w-14', 'w-32', 'w-7/10', 'w-24', 'w-32', 'w-20'],
  ['w-14', 'w-32', 'w-7/10', 'w-24', 'w-32', 'w-20'],
  ['w-14', 'w-32', 'w-7/10', 'w-24', 'w-32', 'w-20'],
  ['w-14', 'w-32', 'w-7/10', 'w-24', 'w-32', 'w-20'],
]
const CHIP_WIDTHS = ['w-24', 'w-40', 'w-38', 'w-37', 'w-26']
const SKELETON_CARDS = 4

// Same blocks as the view, each at the height of the real content; the h1 and the lead line stay outside Suspense.
export const AdminOrderTableSkeleton = () => (
  <div aria-busy="true" className="flex flex-col gap-6 md:gap-8">
    <p className="sr-only">Đang tải…</p>
    <div className="flex flex-wrap gap-2">
      {CHIP_WIDTHS.map((width) => (
        <Skeleton key={width} className={`h-11 rounded-md ${width}`} />
      ))}
    </div>
    <Skeleton className="h-6 w-16" />
    <div className="-mx-4 hidden md:block">
      <table aria-hidden="true" className="w-full border-separate border-spacing-0 text-left">
        <thead>
          <tr>
            <th className={HEAD_FIRST}>Mã đơn</th>
            <th className={HEAD}>Thời gian</th>
            <th className={cn(HEAD, 'w-full')}>Sản phẩm</th>
            <th className={cn(HEAD, 'text-right')}>Tổng</th>
            <th className={HEAD}>Trạng thái</th>
            <th className={cn(HEAD, 'pr-4')}>Nguồn</th>
          </tr>
        </thead>
        <tbody>
          {SKELETON_ROWS.map((widths, index) => (
            <tr key={index}>
              {widths.map((width, column) => (
                <td key={column} className={cn(CELL, column === 0 && 'border-l-4 border-l-transparent pl-3', column === 5 && 'pr-4')}>
                  <Skeleton className={cn('h-6', width, column === 3 && 'ml-auto')} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <ul aria-hidden="true" className="-mx-4 flex flex-col border-b border-border md:hidden">
      {Array.from({ length: SKELETON_CARDS }, (_, index) => (
        <li key={index} className="flex flex-col gap-1 border-t border-l-4 border-border border-l-transparent py-4 pr-4 pl-3">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-6 w-28" />
          </div>
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-6 w-11/12" />
          <Skeleton className="h-6 w-24" />
        </li>
      ))}
    </ul>
  </div>
)
