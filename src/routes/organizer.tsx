import { createFileRoute } from "@tanstack/react-router";
import { OrganizerPage } from "@/components/mentoring/organizer";
import { organizerOptions } from "@/lib/organizer";
import { meta, filterSearch } from "@/lib/operations";

export const Route = createFileRoute("/organizer")({
  validateSearch: filterSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(organizerOptions),
  head: () => meta("صفحة المنظم"),
  component: OrganizerPage,
  errorComponent: () => <div className="route-error">تعذر تحميل بيانات المنظم. أعد تحميل الصفحة للمحاولة مجدداً.</div>,
  notFoundComponent: () => <div>الصفحة غير موجودة</div>,
});