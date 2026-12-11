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
      <button className="ml-auto shrink-0 pb-2.5 text-accent hover:underline" onClick={() => setOpen(true)}>
        Add product
      </button>
    );

  return (
    <form action={action} className="ml-auto flex shrink-0 items-center gap-2 pb-2">
      <input type="hidden" name="vertical_id" value={verticalId} />
      <input name="name" className="input h-8 w-52" placeholder="Product name" required autoFocus aria-label="Product name" />
      <button className="btn-primary btn-sm" disabled={pending}>
        {pending ? "Adding…" : "Add"}
      </button>
      <button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(false)}>
        Cancel
      </button>
      {state.error && <p className="text-[12px] text-red-700">{state.error}</p>}
    </form>
  );
}
