import { getSession } from "@/lib/session";
import { ASSET_LIST_SELECT, type AssetListItem } from "@/lib/types";
import AssetTable from "@/components/asset-table";

export default async function Home() {
  const s = await getSession();

  const { data: recent } = await s.supabase
    .from("assets")
    .select(ASSET_LIST_SELECT)
    .is("deleted_at", null)
    .eq("status", "approved")
    .order("updated_at", { ascending: false })
    .limit(25)
    .returns<AssetListItem[]>();

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-[22px] font-semibold tracking-tight">All files</h1>
        <p className="mt-1 text-muted">Latest approved files across every vertical.</p>
      </div>
      <AssetTable
        assets={recent ?? []}
        showVertical
        empty="No approved files yet. Open a vertical from the left to upload the first one."
      />
    </div>
  );
}
