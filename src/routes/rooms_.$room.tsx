import { createFileRoute, notFound } from "@tanstack/react-router";
import { RoomView } from "@/components/mentoring/workspace";
import { operationsOptions, meta, filterSearch } from "@/lib/operations";
import { ALL_ROOMS, asFloor, validRoom, parseRoomRef } from "@/lib/mentoring";
export const Route = createFileRoute("/rooms_/$room")({
  validateSearch: filterSearch,
  loader: ({ context, params }) => {
    if (!ALL_ROOMS.some((r) => r.number === parseRoomRef(params.room))) throw notFound();
    return context.queryClient.ensureQueryData(operationsOptions);
  },
  head: () => meta("إدارة القاعة"),
  component: Page,
  errorComponent: () => <div>تعذر تحميل القاعة</div>,
  notFoundComponent: () => <div>القاعة غير موجودة</div>,
});
function Page() {
  const { room } = Route.useParams();
  const floor = asFloor(Route.useSearch().floor);
  if (!validRoom(parseRoomRef(room), floor)) return <div>القاعة غير موجودة</div>;
  return <RoomView room={parseRoomRef(room)} floor={floor} />;
}
