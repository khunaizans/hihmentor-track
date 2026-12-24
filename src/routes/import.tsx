import { createFileRoute } from "@tanstack/react-router";
import { ImportView } from "@/components/mentoring/admin";
import { operationsOptions, meta, filterSearch } from "@/lib/operations";
export const Route = createFileRoute("/import")({
  validateSearch: filterSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(operationsOptions),
  head: () => meta("استيراد البيانات"),
  component: () => <ImportView />,
  errorComponent: () => (
    <div className="route-error">تعذر تحميل البيانات. أعد تحميل الصفحة للمحاولة مجدداً.</div>
  ),
  notFoundComponent: () => <div>الصفحة غير موجودة</div>,
});
