import { createFileRoute } from "@tanstack/react-router";
import { UsersView } from "@/components/mentoring/admin";
import { operationsOptions, meta, filterSearch } from "@/lib/operations";
export const Route = createFileRoute("/users")({
  validateSearch: filterSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(operationsOptions),
  head: () => meta("إدارة المستخدمين"),
  component: () => <UsersView />,
  errorComponent: () => (
    <div className="route-error">تعذر تحميل البيانات. أعد تحميل الصفحة للمحاولة مجدداً.</div>
  ),
  notFoundComponent: () => <div>الصفحة غير موجودة</div>,
});
