import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/mentoring/workspace";
import { operationsOptions, meta, filterSearch } from "@/lib/operations";
export const Route = createFileRoute("/")({
  validateSearch: filterSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(operationsOptions),
  head: () => meta("لوحة التحكم"),
  component: () => <Dashboard />,
  errorComponent: () => (
    <div className="route-error">تعذر تحميل البيانات. أعد تحميل الصفحة للمحاولة مجدداً.</div>
  ),
  notFoundComponent: () => <div>الصفحة غير موجودة</div>,
});
