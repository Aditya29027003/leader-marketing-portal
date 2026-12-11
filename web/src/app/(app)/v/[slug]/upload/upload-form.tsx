"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadVersion } from "@/lib/upload";
import { ASSET_TYPES, MAX_UPLOAD_BYTES, type AssetType, type Product, type Vertical } from "@/lib/types";
import { formatBytes, typeLabel } from "@/lib/format";
import FileMark from "@/components/file-mark";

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
    if (!file) return setError("Choose a file to upload.");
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
    <form onSubmit={submit} className="panel divide-y divide-line">
      <div className="p-6">
        <label
          className={`flex cursor-pointer items-center gap-4 rounded-[6px] border border-dashed px-5 py-6 ${
            file ? "border-accent bg-accent-soft" : "border-faint hover:border-accent"
          }`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files?.[0] ?? null);
          }}
        >
          <input type="file" className="sr-only" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          {file ? (
            <>
              <FileMark fileName={file.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{file.name}</p>
                <p className="text-[12px] text-muted">
                  {formatBytes(file.size)}. Click to choose a different file.
                </p>
                {file.size > MAX_UPLOAD_BYTES && (
                  <p className="mt-1 text-[12px] text-red-700">
                    Too large: the limit is {formatBytes(MAX_UPLOAD_BYTES)} per file.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div>
              <p className="font-medium">Drop a file here, or click to choose one</p>
              <p className="text-[12px] text-muted">PDF, image, video, presentation or document, up to {formatBytes(MAX_UPLOAD_BYTES)}</p>
            </div>
          )}
        </label>
      </div>

      <div className="space-y-5 p-6">
        <div>
          <label className="label" htmlFor="title">Title</label>
          <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="product">Product</label>
            <select id="product" className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">General (not tied to a product)</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="type">Type</label>
            <select id="type" className="input" value={type} onChange={(e) => setType(e.target.value as AssetType)}>
              {ASSET_TYPES.map((t) => (
                <option key={t} value={t}>{typeLabel(t)}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="desc">Description <span className="font-normal text-muted">(optional)</span></label>
          <textarea id="desc" className="input min-h-20" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="tags">Tags <span className="font-normal text-muted">(separate with commas)</span></label>
            <input id="tags" className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="humanoid, robotics" />
          </div>
          <div>
            <label className="label" htmlFor="expires">Expiry date <span className="font-normal text-muted">(optional)</span></label>
            <input id="expires" type="date" className="input" value={expires} onChange={(e) => setExpires(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 p-6">
        {canApprove ? (
          <label className="flex items-center gap-2">
            <input type="checkbox" className="accent-[#0E6B67]" checked={approve} onChange={(e) => setApprove(e.target.checked)} />
            Publish now, so everyone in the company can see it
          </label>
        ) : (
          <p className="text-muted">Saved as a draft until the {vertical.name} owner approves it.</p>
        )}
        <div className="flex items-center gap-3">
          {busy && <span className="text-muted">{step}</span>}
          <button className="btn-primary" disabled={busy || !file || file.size > MAX_UPLOAD_BYTES}>
            {busy ? "Uploading…" : "Upload file"}
          </button>
        </div>
        {error && <p className="w-full rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-red-800">{error}</p>}
      </div>
    </form>
  );
}
