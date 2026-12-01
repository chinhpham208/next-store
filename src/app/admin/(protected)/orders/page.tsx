import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { requireAdminPage } from "@/features/admin";
import { AdminOrderTable, AdminOrderTableSkeleton } from "@/features/orders/admin";

export const metadata: Metadata = { title: "Đơn hàng" };

type OrdersPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// US-14 (plan M6 Task 11). View only: no action, no route handler, no file to download. The page checks the session
// itself, first: the (protected) layout does not keep it from rendering (audit PR #106 H1,
// src/admin-session-checks.test.ts). `searchParams` is awaited inside <Suspense>, by the table, and the rows are read
// there, never cached; ?status= and ?page= go through parseOrderListParams only.
export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  await requireAdminPage();
  return (
    <Container className="flex flex-col gap-6 pt-10 pb-16 md:gap-8 md:pt-16 md:pb-24">
      <h1 id="admin-orders-heading" className="text-4xl font-bold tracking-tight md:text-5xl">
        Đơn hàng
      </h1>
      <p className="max-w-xl text-muted-foreground md:text-lg">
        Đơn mới nhất ở trên. Trang này chỉ để xem; hoàn tiền làm ngoài ứng dụng.
      </p>
      <Suspense fallback={<AdminOrderTableSkeleton />}>
        <AdminOrderTable searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}
