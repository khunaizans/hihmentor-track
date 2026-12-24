import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { meta } from "@/lib/operations";
export const Route = createFileRoute("/reset-password")({
  head: () => meta("إعادة تعيين كلمة المرور"),
  component: Reset,
});
function Reset() {
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    setRecovery(window.location.hash.includes("type=recovery"));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => subscription.unsubscribe();
  }, []);
  return (
    <div className="reset-page">
      <form
        className="panel form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const { error } = await supabase.auth.updateUser({ password });
          setMessage(error ? "تعذر تحديث كلمة المرور" : "تم تحديث كلمة المرور بنجاح");
        }}
      >
        <h1>إعادة تعيين كلمة المرور</h1>
        {recovery ? (
          <>
            <label>
              كلمة المرور الجديدة
              <input
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button className="btn-primary">حفظ كلمة المرور</button>
          </>
        ) : (
          <p>افتح هذه الصفحة من رابط استعادة كلمة المرور في بريدك الإلكتروني.</p>
        )}
        <p role="status">{message}</p>
      </form>
    </div>
  );
}
