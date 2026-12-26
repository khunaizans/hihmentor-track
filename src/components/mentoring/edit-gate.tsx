import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Lock, LockOpen } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getEditing, unlockEditingFn, lockEditingFn } from "@/lib/state.functions";

const MESSAGES = {
  wrong: "الرمز غير صحيح",
  blocked: "محاولات كثيرة؛ حاول بعد قليل",
  unset: "لم يُضبط رمز التعديل بعد",
} as const;

// Viewing is open to everyone; changing anything needs the shared edit code once per device.
export function EditGate() {
  const qc = useQueryClient();
  const read = useServerFn(getEditing);
  const unlock = useServerFn(unlockEditingFn);
  const lock = useServerFn(lockEditingFn);
  const { data } = useQuery({ queryKey: ["editing"], queryFn: () => read(), staleTime: 60_000 });
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const ask = () => { void qc.invalidateQueries({ queryKey: ["editing"] }); setOpen(true); };
    window.addEventListener("edit-locked", ask);
    return () => window.removeEventListener("edit-locked", ask);
  }, [qc]);
  const unlocked = !!data?.unlocked;
  return (
    <>
      <button
        type="button"
        className="edit-gate"
        data-unlocked={unlocked}
        onClick={async () => {
          if (!unlocked) { setError(""); setOpen(true); return; }
          await lock();
          await qc.invalidateQueries({ queryKey: ["editing"] });
          toast.success("تم قفل التعديل");
        }}
      >
        {unlocked ? <LockOpen size={16} /> : <Lock size={16} />}
        {unlocked ? "التعديل مفتوح · قفل" : "فتح التعديل"}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>رمز التعديل</DialogTitle>
            <DialogDescription>العرض متاح للجميع، والتعديل يحتاج الرمز مرة واحدة على هذا الجهاز.</DialogDescription>
          </DialogHeader>
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const { result } = await unlock({ data: { code } });
                if (result === "ok") {
                  await qc.invalidateQueries({ queryKey: ["editing"] });
                  setCode(""); setError(""); setOpen(false);
                  toast.success("تم فتح التعديل");
                } else setError(MESSAGES[result]);
              } catch { setError("تعذر التحقق؛ أعد المحاولة"); }
              setBusy(false);
            }}
          >
            <label>
              رمز التعديل
              <input type="password" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} required autoFocus />
            </label>
            {error && <p role="alert" className="edit-gate-error">{error}</p>}
            <button type="submit" className="btn-primary" disabled={busy}>فتح التعديل</button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
