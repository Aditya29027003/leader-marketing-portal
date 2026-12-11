"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadVersion } from "@/lib/upload";
import { ASSET_TYPES, MAX_UPLOAD_BYTES, type AssetType, type Product, type Vertical } from "@/lib/types";
import { formatBytes, typeLabel } from "@/lib/format";

function guessType(file: File): AssetType {
  const n = file.name.toLowerCase();
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (/\.(pptx?|key)$/.test(n)) return "presentation";
  if (n.includes("brochure")) return "brochure";
  if (n.includes("datasheet") || n.includes("spec")) return "datasheet";
  if (n.includes("manual") || n.includes("guide")) return "manual";
  if (n.includes("certificate") || n.includes("cert")) return "certificate";
  return "other";
}

export default function UploadForm({
  vertical,
  products,
  defaultProduct,
  canApprove,
}: {
  vertical: Pick<Vertical, "id" | "slug" | "name">;
  products: Product[];
  defaultProduct?: string;
  canApprove: boolean;
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<AssetType>("other");
  const [productId, setProductId] = useState(defaultProduct ?? "");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [expires, setExpires] = useState("");
  const [approve, setApprove] = useState(canApprove);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [error, setError] = useState<string | null>(null);

  function pick(f: File | null) {
    setFile(f);
    if (f) {
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "));
      setType(guessType(f));
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError("Choose a file.");
    setError(null);
    setBusy(true);
    const supabase = createClient();
    let assetId: string | null = null;
    try {
      setStep("Creating asset…");
      const { data, error } = await supabase
        .from("assets")
        .insert({
          vertical_id: vertical.id,
          product_id: productId || null,
          title: title.trim(),
          description: description.trim() || null,
          asset_type: type,
          tags: tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
          expires_at: expires ? new Date(expires).toISOString() : null,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      assetId = data.id;

      setStep(`Uploading ${formatBytes(file.size)}…`);
      await uploadVersion(supabase, { verticalId: vertical.id, assetId: data.id, file });

      if (approve && canApprove) {
        setStep("Approving…");
        const { error: aErr } = await supabase.from("assets").update({ status: "approved" }).eq("id", data.id);
        if (aErr) throw new Error(aErr.message);
      }
      router.push(`/assets/${data.id}`);
      router.refresh();
    } catch (err) {
      setBusy(false);
      setStep("");
      const msg = err instanceof Error ? err.message : String(err);
      if (assetId) {
        // Asset row exists as a draft without a file; send them there to retry the upload.
        router.push(`/assets/${assetId}?error=${encodeURIComponent(msg)}`);
      } else {
        setError(msg);
      }
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-5 p-6">
      <label
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
          file ? "border-brand-600 bg-brand-50" : "border-slate-300 hover:border-brand-600"
        }`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0] ?? null);
        }}
      >
        <input type="file" className="hidden" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        {file ? (
          <>
            <p className="font-medium">{file.name}</p>
            <p className="text-sm text-slate-500">{formatBytes(file.size)} · click to change</p>
            {file.size > MAX_UPLOAD_BYTES && (
              <p className="mt-2 text-sm text-red-600">Over the {formatBytes(MAX_UPLOAD_BYTES)} prototype limit</p>
            )}
          </>
        ) : (
          <>
            <p className="font-medium">Drop a file here or click to browse</p>
            <p className="text-sm text-slate-500">PDF, images, video, decks: up to {formatBytes(MAX_UPLOAD_BYTES)}</p>
          </>
        )}
      </label>

      <div>
        <label className="label">Title</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Type</label>
          <select className="input" value={type} onChange={(e) => setType(e.target.value as AssetType)}>
            {ASSET_TYPES.map((t) => (
              <option key={t} value={t}>{typeLabel(t)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Product</label>
          <select className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">General ({vertical.name})</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="label">Description</label>
        <textarea className="input min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Tags <span className="font-normal text-slate-400">(comma separated)</span></label>
          <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="humanoid, robotics, 2026" />
        </div>
        <div>
          <label className="label">Expires <span className="font-normal text-slate-400">(optional)</span></label>
          <input type="date" className="input" value={expires} onChange={(e) => setExpires(e.target.value)} />
        </div>
      </div>

      {canApprove ? (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={approve} onChange={(e) => setApprove(e.target.checked)} />
          Approve now (visible to everyone in the company)
        </label>
      ) : (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          This will be saved as a draft. The {vertical.name} owner approves it before everyone can see it.
        </p>
      )}

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex items-center justify-end gap-3">
        {busy && <span className="text-sm text-slate-500">{step}</span>}
        <button className="btn-primary" disabled={busy || !file || file.size > MAX_UPLOAD_BYTES}>
          {busy ? "Uploading…" : "Upload"}
        </button>
      </div>
    </form>
  );
}
