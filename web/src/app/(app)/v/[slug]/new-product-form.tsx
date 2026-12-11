"use client";

import { useActionState, useState } from "react";
import { createProduct, type ActionResult } from "../../actions";

export default function NewProductForm({ verticalId }: { verticalId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult, FormData>(async (prev, fd) => {
    const res = await createProduct(prev, fd);
    if (res.ok) setOpen(false);
    return res;
  }, {});

  if (!open)
    return (
      <button className="mt-2 w-full rounded-lg px-2 py-1.5 text-left text-sm text-brand-600 hover:bg-brand-50" onClick={() => setOpen(true)}>
        + New product
      </button>
    );

  return (
    <form action={action} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
      <input type="hidden" name="vertical_id" value={verticalId} />
      <input name="name" className="input" placeholder="Product name" required autoFocus />
      <input name="description" className="input" placeholder="Short description (optional)" />
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary flex-1" disabled={pending}>
          {pending ? "Saving…" : "Add"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
