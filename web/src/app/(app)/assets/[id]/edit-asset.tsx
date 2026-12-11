"use client";

import { useActionState, useState } from "react";
import { updateAsset, type ActionResult } from "../../actions";
import { ASSET_TYPES, type Asset, type Product } from "@/lib/types";
import { typeLabel } from "@/lib/format";

export default function EditAsset({ asset, products }: { asset: Asset; products: Product[] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult, FormData>(async (prev, fd) => {
    const res = await updateAsset(prev, fd);
    if (res.ok) setOpen(false);
    return res;
  }, {});

  if (!open)
    return (
      <button className="btn-secondary btn-sm w-full" onClick={() => setOpen(true)}>
        Edit details
      </button>
    );

  return (
    <form action={action} className="space-y-3 border-t border-line pt-3">
      <input type="hidden" name="id" value={asset.id} />
      <div>
        <label className="label">Title</label>
        <input name="title" className="input" defaultValue={asset.title} required />
      </div>
      <div>
        <label className="label">Type</label>
        <select name="asset_type" className="input" defaultValue={asset.asset_type}>
          {ASSET_TYPES.map((t) => (
            <option key={t} value={t}>{typeLabel(t)}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Product</label>
        <select name="product_id" className="input" defaultValue={asset.product_id ?? ""}>
          <option value="">General</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Description</label>
        <textarea name="description" className="input min-h-20" defaultValue={asset.description ?? ""} />
      </div>
      <div>
        <label className="label">Tags</label>
        <input name="tags" className="input" defaultValue={asset.tags.join(", ")} />
      </div>
      <div>
        <label className="label">Expires</label>
        <input name="expires_at" type="date" className="input" defaultValue={asset.expires_at?.slice(0, 10) ?? ""} />
      </div>
      {state.error && <p className="text-[12px] text-red-700">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary btn-sm flex-1" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        <button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
