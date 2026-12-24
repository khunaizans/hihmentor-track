import { createFileRoute } from "@tanstack/react-router";
import { MapView } from "@/components/mentoring/workspace";
import { operationsOptions, meta, filterSearch } from "@/lib/operations";
export const Route = createFileRoute("/map")({
  validateSearch: filterSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(operationsOptions),
  head: () => meta("الخريطة التفاعلية"),
  component: () => <MapView />,
  errorComponent: () => (
    <div className="route-error">تعذر تحميل البيانات. أعد تحميل الصفحة للمحاولة مجدداً.</div>
  ),
  notFoundComponent: () => <div>الصفحة غير موجودة</div>,
});
