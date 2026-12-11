import Link from "next/link";
import { getSession } from "@/lib/session";
import { ASSET_LIST_SELECT, type AssetListItem } from "@/lib/types";
import AssetCard from "@/components/asset-card";

export default async function Home() {
  const s = await getSession();

  const [{ data: recent }, { data: counts }] = await Promise.all([
    s.supabase
      .from("assets")
      .select(ASSET_LIST_SELECT)
      .is("deleted_at", null)
      .eq("status", "approved")
      .order("updated_at", { ascending: false })
      .limit(9)
      .returns<AssetListItem[]>(),
    s.supabase.from("assets").select("vertical_id").is("deleted_at", null).eq("status", "approved"),
  ]);

  const countBy = new Map<string, number>();
  (counts ?? []).forEach((r) => countBy.set(r.vertical_id, (countBy.get(r.vertical_id) ?? 0) + 1));

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold">
          Hi {s.profile?.full_name?.split(" ")[0] || "there"}
        </h1>
        <p className="text-slate-500">Every approved brochure, datasheet and video across Leader, in one place.</p>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Verticals</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {s.verticals.map((v) => (
            <Link key={v.id} href={`/v/${v.slug}`} className="card p-4 transition hover:border-brand-600 hover:shadow-sm">
              <p className="font-medium">{v.name}</p>
              <p className="mt-1 text-sm text-slate-500">{countBy.get(v.id) ?? 0} assets</p>
              <p className="mt-2 text-xs text-brand-600">{s.roleLabel(v.id)}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Recently updated</h2>
        {recent && recent.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {recent.map((a) => (
              <AssetCard key={a.id} asset={a} showVertical />
            ))}
          </div>
        ) : (
          <p className="card p-6 text-sm text-slate-500">No approved assets yet. Marketing owners can start uploading from a vertical page.</p>
        )}
      </section>
    </div>
  );
}
