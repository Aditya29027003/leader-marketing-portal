import { getSession } from "@/lib/session";
import { ASSET_LIST_SELECT, type AssetListItem } from "@/lib/types";
import AssetCard from "@/components/asset-card";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const s = await getSession();
  const term = q.trim();

  let results: AssetListItem[] = [];
  if (term) {
    // Full-text (title > tags > description), plus a title substring match so partial words like "boost" still hit.
    const like = `%${term.replace(/[%_,()]/g, " ")}%`;
    const [fts, sub] = await Promise.all([
      s.supabase
        .from("assets")
        .select(ASSET_LIST_SELECT)
        .is("deleted_at", null)
        .textSearch("search", term, { type: "websearch", config: "english" })
        .limit(50)
        .returns<AssetListItem[]>(),
      s.supabase
        .from("assets")
        .select(ASSET_LIST_SELECT)
        .is("deleted_at", null)
        .ilike("title", like)
        .limit(50)
        .returns<AssetListItem[]>(),
    ]);
    const seen = new Set<string>();
    results = [...(fts.data ?? []), ...(sub.data ?? [])].filter((a) => !seen.has(a.id) && !!seen.add(a.id));
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">
        {term ? <>Results for “{term}”</> : "Search"}
        {term && <span className="ml-2 text-sm font-normal text-slate-500">{results.length} found</span>}
      </h1>
      {term && results.length === 0 && <p className="card p-6 text-sm text-slate-500">No assets match. Try a product name, type or tag.</p>}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {results.map((a) => (
          <AssetCard key={a.id} asset={a} showVertical />
        ))}
      </div>
    </div>
  );
}
