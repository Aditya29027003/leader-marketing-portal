import { getSession } from "@/lib/session";
import { ASSET_LIST_SELECT, type AssetListItem } from "@/lib/types";
import AssetTable from "@/components/asset-table";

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
      s.supabase.from("assets").select(ASSET_LIST_SELECT).is("deleted_at", null).ilike("title", like).limit(50).returns<AssetListItem[]>(),
    ]);
    const seen = new Set<string>();
    results = [...(fts.data ?? []), ...(sub.data ?? [])].filter((a) => !seen.has(a.id) && !!seen.add(a.id));
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-[22px] font-semibold tracking-tight">{term ? `Results for “${term}”` : "Search"}</h1>
        {term && (
          <p className="mt-1 text-muted">
            {results.length} {results.length === 1 ? "file" : "files"}
          </p>
        )}
      </div>
      {term ? (
        <AssetTable assets={results} showVertical empty="Nothing matches. Try a product name, a file type, or a tag." />
      ) : (
        <p className="text-muted">Type in the search bar above to find files.</p>
      )}
    </div>
  );
}
