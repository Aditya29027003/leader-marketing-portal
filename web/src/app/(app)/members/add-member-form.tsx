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
    <form ref={ref} action={action} className="flex flex-wrap items-start gap-2">
      <input type="hidden" name="vertical_id" value={verticalId} />
      <input name="email" type="email" required placeholder="colleague@leaderedutech.com" className="input max-w-xs flex-1" />
      <select name="role" className="input w-auto" defaultValue="contributor">
        <option value="contributor">Contributor</option>
        <option value="owner">Owner</option>
      </select>
      <button className="btn-primary" disabled={pending}>{pending ? "Adding…" : "Add"}</button>
      {state.error && <p className="w-full text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
