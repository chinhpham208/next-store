// The admin entry of orders (ADR-0023, plan M6 Task 11): only src/app/admin/** imports it (dependency-cruiser
// `admin-entries-only-from-admin`), as for products and monitoring. index.ts is the entry of what the shop side reaches
// (checkout, the webhook); nothing of the admin list is re-exported there. scripts/check-admin-bundle.mjs checks the
// build after `next build`.
export { listOrdersForAdmin } from '@/features/orders/admin-queries'
export type { AdminOrderList } from '@/features/orders/admin-queries'
export { AdminOrderTable, AdminOrderTableSkeleton, AdminOrderTableView } from '@/features/orders/components/admin-order-table'
export { OrderStatusFilter } from '@/features/orders/components/order-status-filter'
export { ORDERS_PAGE_SIZE, parseOrderListParams } from '@/features/orders/list-params'
export type { OrderListFilter, OrderListParams } from '@/features/orders/list-params'
export type { AdminOrderRow } from '@/features/orders/types'
