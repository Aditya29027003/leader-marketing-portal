"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadVersion } from "@/lib/upload";
import { formatBytes } from "@/lib/format";

export default function NewVersion({ assetId, verticalId }: { assetId: string; verticalId: string }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await uploadVersion(createClient(), { verticalId, assetId, file, notes });
      setFile(null);
      setNotes("");
      router.replace(`/assets/${assetId}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2">
            <label className="btn-secondary btn-sm cursor-pointer">
        {file ? file.name : "Upload new version"}
        <input type="file" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      {file && (
        <>
          <input className="input h-8 max-w-xs" placeholder="What changed? (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <button className="btn-primary btn-sm" disabled={busy}>
            {busy ? "Uploading…" : `Upload ${formatBytes(file.size)}`}
          </button>
        </>
      )}
      {error && <p className="w-full text-[12px] text-red-700">{error}</p>}
    </form>
  );
}
