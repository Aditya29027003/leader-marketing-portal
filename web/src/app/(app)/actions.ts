"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/format";
import { ASSET_TYPES, type AssetStatus, type VerticalRole } from "@/lib/types";

// All writes run with the signed-in user's session, so Postgres row-level security
// is the real gatekeeper. These actions only shape input and report errors nicely.

export type ActionResult = { error?: string; ok?: boolean };

function friendly(msg: string) {
  if (msg.includes("row-level security")) return "You don't have permission to do that.";
  if (msg.includes("duplicate key")) return "That already exists.";
  return msg;
}

export async function createProduct(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const vertical_id = String(formData.get("vertical_id"));
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  if (!name) return { error: "Product name is required." };
  const { error } = await supabase.from("products").insert({ vertical_id, name, slug: slugify(name), description });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/v/[slug]", "page");
  return { ok: true };
}

export async function updateAsset(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const asset_type = String(formData.get("asset_type"));
  if (!ASSET_TYPES.includes(asset_type as (typeof ASSET_TYPES)[number])) return { error: "Invalid type." };
  const expires = String(formData.get("expires_at") ?? "");
  const { error, count } = await supabase
    .from("assets")
    .update(
      {
        title: String(formData.get("title") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim() || null,
        asset_type,
        product_id: String(formData.get("product_id") ?? "") || null,
        tags: String(formData.get("tags") ?? "")
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
        expires_at: expires ? new Date(expires).toISOString() : null,
      },
      { count: "exact" },
    )
    .eq("id", id);
  if (error) return { error: friendly(error.message) };
  if (count === 0) return { error: "You don't have permission to edit this asset." };
  revalidatePath(`/assets/${id}`);
  return { ok: true };
}

export async function setAssetStatus(id: string, status: AssetStatus): Promise<ActionResult> {
  const supabase = await createClient();
  const { error, count } = await supabase.from("assets").update({ status }, { count: "exact" }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  if (count === 0) return { error: "You don't have permission to change this asset." };
  revalidatePath(`/assets/${id}`);
  return { ok: true };
}

export async function trashAsset(id: string, verticalSlug: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("trash_asset", { p_asset_id: id });
  if (error) return { error: friendly(error.message) };
  redirect(`/v/${verticalSlug}`);
}

export async function restoreAsset(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("restore_asset", { p_asset_id: id });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/trash");
  return { ok: true };
}

export async function deleteAssetForever(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: versions } = await supabase.from("asset_versions").select("storage_path").eq("asset_id", id);
  const { error, count } = await supabase.from("assets").delete({ count: "exact" }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  if (count === 0) return { error: "Only the vertical owner can permanently delete." };
  if (versions?.length) await supabase.storage.from("assets").remove(versions.map((v) => v.storage_path));
  revalidatePath("/trash");
  return { ok: true };
}

export async function addMember(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const vertical_id = String(formData.get("vertical_id"));
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role")) as VerticalRole;
  const { data: profile } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  if (!profile) return { error: `${email} hasn't signed up yet. Ask them to create an account first.` };
  const { data: me } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("vertical_members")
    .upsert({ vertical_id, user_id: profile.id, role, added_by: me.user?.id });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/members");
  return { ok: true };
}

export async function removeMember(verticalId: string, userId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("vertical_members")
    .delete({ count: "exact" })
    .eq("vertical_id", verticalId)
    .eq("user_id", userId);
  if (error) return { error: friendly(error.message) };
  if (count === 0) return { error: "You don't have permission to remove this member." };
  revalidatePath("/members");
  return { ok: true };
}
