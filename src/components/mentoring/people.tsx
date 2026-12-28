import { useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Trash2 } from "lucide-react";
import { optimisticWrite, changePerson, removePerson, refreshState, type LiveState } from "@/lib/store";
import { deletePerson, savePersonRemote } from "@/lib/organizer";
import { ALL_ROOMS, FLOORS, asFloor, parseRoomKey, roomLabel, validRoom, teamRoom, type Floor } from "@/lib/mentoring";
import type { Mentor, Participant } from "@/lib/operations";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { FilterSelect } from "./filter-select";

export type PeopleKind = "mentors" | "participants";
type PersonInput = {
  name: string;
  external_id: string | null;
  room_number: number | null;
  room_key?: string | null;
  floor?: Floor;
  team_number: string | null;
};

export async function savePerson(kind: PeopleKind, row: PersonInput, id: string | null, qc: QueryClient) {
  const personId = id ?? crypto.randomUUID();
  const state = qc.getQueryData<LiveState>(["operations"]) ?? qc.getQueryData<LiveState>(["organizer"]);
  const current = state?.[kind].find((p) => p.id === personId);
  const floor = row.floor ?? "ground";
  const room = row.room_key === "ground-open-hall" ? "open-hall" : row.room_number;
  const place = room !== null && validRoom(room, kind === "mentors" ? "ground" : floor)
    ? { room_number: room === "open-hall" ? null : room, room_key: `${floor}-${room}`, floor }
    : room !== null && current
      ? {}
      : { room_number: null, room_key: null, floor };
  const person = {
    active: true, attendance_status: "absent", status: "available", selected_participants: [], expertise: null,
    expertise_detail: null, updated_at: new Date().toISOString(), mentor_ids: [], first_mentor_id: null,
    deleted_at: null, floor, room_number: null, ...current, ...place,
    name: row.name, external_id: row.external_id, team_number: row.team_number, id: personId,
  } as Mentor | Participant;
  try {
    await optimisticWrite(qc, changePerson(kind, person), async () => {
      const saved = await savePersonRemote(kind, id, { ...row, floor });
      if (!id) person.id = saved;
    });
    return { error: null };
  } catch (error) {
    return { error };
  }
}

function PersonForm({ kind, person, room, onDone }: {
  kind: PeopleKind; person: Mentor | Participant | null; room: string; onDone: () => void;
}) {
  const qc = useQueryClient();
  const team = person && "team_number" in person ? person : null;
  const storedRoom = team && teamRoom(team) !== null ? `${asFloor(team.floor)}-${teamRoom(team)}` : room;
  const [name, setName] = useState(person?.name ?? "");
  const [external, setExternal] = useState(person?.external_id ?? "");
  const [teamNumber, setTeamNumber] = useState(team?.team_number ?? "");
  const [place, setPlace] = useState(storedRoom);
  const [busy, setBusy] = useState(false);
  const unused = team?.room_number && !parseRoomKey(storedRoom)
    ? [{ value: storedRoom, label: `${roomLabel(team.room_number, asFloor(team.floor))} (غير مفعّلة)` }]
    : [];
  return (
    <form
      className="form-stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const chosen = parseRoomKey(place);
        const [floor, number] = place.split("-");
        const { error } = await savePerson(
          kind,
          {
            name: name.trim(),
            external_id: external.trim() || null,
            room_number: kind === "mentors" ? (person?.room_number ?? null) : chosen?.number === "open-hall" ? null : number ? Number(number) : null,
            ...(kind === "participants" ? { room_key: chosen?.key ?? null } : {}),
            floor: asFloor(floor),
            team_number: teamNumber.trim() || null,
          },
          person?.id ?? null,
          qc,
        );
        setBusy(false);
        if (error) {
          toast.error("تعذر الحفظ. تحقق من أن الرقم التعريفي غير مستخدم وحاول مجدداً.");
          return;
        }
        toast.success("تم الحفظ");
        onDone();
        refreshState(qc);
      }}
    >
      <label>
        الاسم
        <input required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        الرقم التعريفي
        <input maxLength={200} value={external} onChange={(e) => setExternal(e.target.value)} />
      </label>
      {kind === "participants" && (
        <>
          <label>
            رقم الفريق
            <input maxLength={200} value={teamNumber} onChange={(e) => setTeamNumber(e.target.value)} />
          </label>
          <FilterSelect
            value={place}
            onChange={setPlace}
            label="رقم القاعة"
            options={[
              { value: "all", label: "بدون قاعة" },
              ...unused,
              ...ALL_ROOMS.map((r) => ({ value: r.key, label: roomLabel(r.number, r.floor) })),
            ]}
          />
        </>
      )}
      <button className="btn-primary" disabled={busy}>
        حفظ البيانات
      </button>
    </form>
  );
}

export function PersonDialog({ kind, person = null, room = "", open, onOpenChange }: {
  kind: PeopleKind; person?: Mentor | Participant | null; room?: string; open: boolean; onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl">
        <DialogTitle>
          {person ? "تعديل" : "إضافة"} {kind === "mentors" ? "مرشد" : "فريق"}
        </DialogTitle>
        <DialogDescription>الأسماء المتطابقة مسموحة؛ لكل سجل معرّف مستقل.</DialogDescription>
        <PersonForm kind={kind} person={person} room={room} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

// Edit and delete buttons shared by the admin lists and the admin room panels.
export function PersonActions({ kind, person }: { kind: PeopleKind; person: Mentor | Participant }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  return (
    <>
      <button type="button" aria-label={`تعديل ${person.name}`} onClick={() => setEditing(true)}>
        <Pencil size={15} /> تعديل
      </button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <button type="button" className="delete-person" aria-label={`حذف ${person.name}`}>
            <Trash2 size={15} /> حذف
          </button>
        </AlertDialogTrigger>
        <AlertDialogContent dir="rtl">
          <AlertDialogTitle>حذف «{person.name}»؟</AlertDialogTitle>
          <AlertDialogDescription>
            {kind === "mentors"
              ? "سيختفي المرشد من جميع الصفحات والإحصائيات ومن الفرق التي اختارته."
              : "سيختفي الفريق من القاعة وجميع الصفحات والإحصائيات."}
          </AlertDialogDescription>
          <div className="flex gap-2">
            <AlertDialogAction
              className="btn-danger"
              onClick={() => {
                optimisticWrite(qc, removePerson(kind, person.id), () => deletePerson(kind, person.id))
                  .then(() => toast.success("تم الحذف"))
                  .catch(() => toast.error("تعذر الحذف؛ أُعيد السجل، حاول مجدداً"));
              }}
            >
              حذف
            </AlertDialogAction>
            <AlertDialogCancel className="mt-0">إلغاء</AlertDialogCancel>
          </div>
        </AlertDialogContent>
      </AlertDialog>
      <PersonDialog kind={kind} person={person} open={editing} onOpenChange={setEditing} />
    </>
  );
}
