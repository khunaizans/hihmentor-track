import { createFileRoute } from "@tanstack/react-router";
import { PeopleView } from "@/components/mentoring/admin";
import { operationsOptions, meta, filterSearch } from "@/lib/operations";
export const Route = createFileRoute("/mentors")({
  validateSearch: filterSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(operationsOptions),
  head: () => meta("المرشدون"),
  component: () => <PeopleView kind="mentors" />,
  errorComponent: () => (
    <div className="route-error">تعذر تحميل البيانات. أعد تحميل الصفحة للمحاولة مجدداً.</div>
  ),
  notFoundComponent: () => <div>الصفحة غير موجودة</div>,
});
