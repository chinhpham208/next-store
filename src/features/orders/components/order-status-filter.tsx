import Link from 'next/link'
import { buildOrdersHref, type OrderListFilter } from '@/features/orders/list-params'
import { ORDER_STATUS_LABELS } from '@/features/orders/labels'

export type OrderStatusFilterProps = { status: OrderListFilter; needsRefundCount: number }

// The category links of the shop (M2), for statuses: chosen = inverted fill + bold + an 8 px square, so the state never
// rests on colour alone (WCAG 1.4.1). "true", not "page": every option links to the same list.
const LINK_CLASS =
  'inline-flex min-h-11 items-center gap-2 rounded-md border border-border-strong px-4 text-sm font-medium text-foreground hover:bg-surface-muted aria-[current=true]:border-foreground aria-[current=true]:bg-foreground aria-[current=true]:font-semibold aria-[current=true]:text-background aria-[current=true]:before:size-2 aria-[current=true]:before:bg-background'

/** Changing the status drops `page`: page 2 of one status means nothing in another. */
export const OrderStatusFilter = ({ status, needsRefundCount }: OrderStatusFilterProps) => {
  const options: { value: OrderListFilter; label: string }[] = [
    { value: 'all', label: 'Tất cả' },
    // The count is always there, zero included: it tells the admin there is nothing to refund.
    { value: 'needs_refund', label: `${ORDER_STATUS_LABELS.needs_refund} (${needsRefundCount})` },
    { value: 'paid', label: ORDER_STATUS_LABELS.paid },
    { value: 'pending', label: ORDER_STATUS_LABELS.pending },
    { value: 'cancelled', label: ORDER_STATUS_LABELS.cancelled },
  ]
  return (
    <nav aria-label="Trạng thái" className="flex flex-col gap-2">
      <span aria-hidden="true" className="text-sm font-medium">
        Trạng thái
      </span>
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => (
          <li key={option.value}>
            <Link
              href={buildOrdersHref({ status: option.value, page: 1 })}
              aria-current={option.value === status ? 'true' : undefined}
              className={LINK_CLASS}
            >
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
