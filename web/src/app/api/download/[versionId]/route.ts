import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Issues a 60-second signed download link. RLS decides whether this user can see the version at all.
export async function GET(request: NextRequest, ctx: RouteContext<"/api/download/[versionId]">) {
  const { versionId } = await ctx.params;
  const supabase = await createClient();
  const { data: version } = await supabase
    .from("asset_versions")
    .select("storage_path,file_name")
    .eq("id", versionId)
    .maybeSingle();
  if (!version) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data, error } = await supabase.storage
    .from("assets")
    .createSignedUrl(version.storage_path, 60, { download: version.file_name });
  if (error || !data) return NextResponse.json({ error: "Could not create download link" }, { status: 500 });
  return NextResponse.redirect(data.signedUrl);
}
