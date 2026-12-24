import { createFileRoute, notFound } from "@tanstack/react-router";
import { RoomView } from "@/components/mentoring/workspace";
import { operationsOptions, meta, filterSearch } from "@/lib/operations";
import { validRoom } from "@/lib/mentoring";
export const Route = createFileRoute("/rooms_/$room")({
  validateSearch: filterSearch,
  loader: ({ context, params }) => {
    if (!validRoom(Number(params.room))) throw notFound();
    return context.queryClient.ensureQueryData(operationsOptions);
  },
  head: () => meta("إدارة القاعة"),
  component: Page,
  errorComponent: () => <div>تعذر تحميل القاعة</div>,
  notFoundComponent: () => <div>القاعة غير موجودة</div>,
});
function Page() {
  const { room } = Route.useParams();
  return <RoomView room={Number(room)} />;
}
