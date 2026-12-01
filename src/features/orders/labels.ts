import type { OrderStatus, PaymentProviderId, RefundReason } from '@/features/orders/types'

// The words for an order, in one place (design-system "Component M6"): the admin list reads them, and the test gateway
// and the confirmation page use the same ones. Records keep them exhaustive against the unions.
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  needs_refund: 'Cần hoàn tiền',
  cancelled: 'Đã huỷ',
}

export const REFUND_REASON_LABELS: Record<RefundReason, string> = {
  'out-of-stock': 'Hết hàng khi thanh toán',
  'amount-mismatch': 'Số tiền không khớp',
}

/** Where an order came from; the fake provider is the test gateway. */
export const PROVIDER_LABELS: Record<PaymentProviderId, string> = {
  fake: 'Thử nghiệm',
}
