import { createFileRoute } from "@tanstack/react-router";
import { HistoryView } from "@/components/mentoring/admin";
import { operationsOptions, meta, filterSearch } from "@/lib/operations";
export const Route = createFileRoute("/reports")({
  validateSearch: filterSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(operationsOptions),
  head: () => meta("التقارير"),
  component: () => <HistoryView reports />,
  errorComponent: () => (
    <div className="route-error">تعذر تحميل البيانات. أعد تحميل الصفحة للمحاولة مجدداً.</div>
  ),
  notFoundComponent: () => <div>الصفحة غير موجودة</div>,
});
