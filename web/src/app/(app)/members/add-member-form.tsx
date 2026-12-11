"use client";

import { useActionState, useEffect, useRef } from "react";
import { addMember, type ActionResult } from "../actions";

export default function AddMemberForm({ verticalId }: { verticalId: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(addMember, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="vertical_id" value={verticalId} />
      <input name="email" type="email" required placeholder="colleague@leaderedutech.com" className="input h-8 max-w-xs flex-1" aria-label="Email address" />
      <select name="role" className="input h-8 w-auto" aria-label="Role" defaultValue="contributor">
        <option value="contributor">Contributor</option>
        <option value="owner">Owner</option>
      </select>
      <button className="btn-primary btn-sm" disabled={pending}>{pending ? "Adding…" : "Add member"}</button>
      {state.error && <p className="w-full text-[12px] text-red-700">{state.error}</p>}
    </form>
  );
}
