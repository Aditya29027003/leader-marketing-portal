import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_UPLOAD_BYTES } from "@/lib/types";
import { formatBytes, safeFileName } from "@/lib/format";

/**
 * Upload a file straight from the browser to storage, then register it as a new asset version.
 * Storage + DB policies check the user can edit this vertical; nothing passes through our server.
 * Path: {vertical_id}/{asset_id}/{random}-{file_name}  (storage policy relies on the first two folders)
 */
export async function uploadVersion(
  supabase: SupabaseClient,
  opts: { verticalId: string; assetId: string; file: File; notes?: string },
) {
  const { verticalId, assetId, file, notes } = opts;
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`File is ${formatBytes(file.size)}. The prototype limit is ${formatBytes(MAX_UPLOAD_BYTES)}.`);
  }
  const path = `${verticalId}/${assetId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;

  const { error: upErr } = await supabase.storage
    .from("assets")
    .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (upErr) throw new Error(`Upload failed: ${upErr.message}`);

  const { error: vErr } = await supabase.from("asset_versions").insert({
    asset_id: assetId,
    version_no: 1, // real number is assigned by the database trigger
    storage_path: path,
    file_name: file.name,
    mime_type: file.type || null,
    size_bytes: file.size,
    notes: notes || null,
  });
  if (vErr) throw new Error(`Saved the file but couldn't register the version: ${vErr.message}`);
}
