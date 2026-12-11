import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { ASSET_LIST_SELECT, ASSET_TYPES, type AssetListItem, type Product } from "@/lib/types";
import { typeLabel } from "@/lib/format";
import AssetCard from "@/components/asset-card";
import NewProductForm from "./new-product-form";

export default async function VerticalPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ product?: string; type?: string; status?: string }>;
}) {
  const { slug } = await params;
  const { product, type, status } = await searchParams;
  const s = await getSession();
  const vertical = s.verticals.find((v) => v.slug === slug);
  if (!vertical) notFound();
  const canEdit = s.canEdit(vertical.id);

  let q = s.supabase
    .from("assets")
    .select(ASSET_LIST_SELECT)
    .eq("vertical_id", vertical.id)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });
  if (product === "none") q = q.is("product_id", null);
  else if (product) q = q.eq("product_id", product);
  if (type) q = q.eq("asset_type", type);
  if (status) q = q.eq("status", status);

  const [{ data: products }, { data: assets }] = await Promise.all([
    s.supabase.from("products").select("*").eq("vertical_id", vertical.id).order("name").returns<Product[]>(),
    q.returns<AssetListItem[]>(),
  ]);

  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { product, type, status, ...patch };
    Object.entries(merged).forEach(([k, v]) => v && p.set(k, v));
    const qs = p.toString();
    return `/v/${slug}${qs ? `?${qs}` : ""}`;
  };
  const chip = (active: boolean) =>
    `whitespace-nowrap rounded-full border px-3 py-1 text-sm ${
      active ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
    }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{s.roleLabel(vertical.id)}</p>
          <h1 className="text-2xl font-semibold">{vertical.name}</h1>
        </div>
        {canEdit && (
          <Link href={`/v/${slug}/upload${product && product !== "none" ? `?product=${product}` : ""}`} className="btn-primary">
            Upload asset
          </Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-4">
          <div className="card p-3">
            <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Products</p>
            <nav className="flex flex-col text-sm">
              <Link href={href({ product: undefined })} className={`rounded-lg px-2 py-1.5 ${!product ? "bg-brand-50 font-medium text-brand-700" : "hover:bg-slate-50"}`}>
                All
              </Link>
              {(products ?? []).map((p) => (
                <Link
                  key={p.id}
                  href={href({ product: p.id })}
                  className={`rounded-lg px-2 py-1.5 ${product === p.id ? "bg-brand-50 font-medium text-brand-700" : "hover:bg-slate-50"}`}
                >
                  {p.name}
                </Link>
              ))}
              <Link href={href({ product: "none" })} className={`rounded-lg px-2 py-1.5 text-slate-500 ${product === "none" ? "bg-brand-50 font-medium text-brand-700" : "hover:bg-slate-50"}`}>
                General (no product)
              </Link>
            </nav>
            {canEdit && <NewProductForm verticalId={vertical.id} />}
          </div>
        </aside>

        <section className="space-y-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            <Link href={href({ type: undefined })} className={chip(!type)}>All types</Link>
            {ASSET_TYPES.map((t) => (
              <Link key={t} href={href({ type: t })} className={chip(type === t)}>
                {typeLabel(t)}
              </Link>
            ))}
          </div>
          {canEdit && (
            <div className="flex gap-2 text-sm">
              <span className="py-1 text-slate-500">Status:</span>
              {[undefined, "draft", "approved", "archived"].map((st) => (
                <Link key={st ?? "all"} href={href({ status: st })} className={chip(status === st)}>
                  {st ?? "All"}
                </Link>
              ))}
            </div>
          )}
          {assets && assets.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2">
              {assets.map((a) => (
                <AssetCard key={a.id} asset={a} />
              ))}
            </div>
          ) : (
            <p className="card p-6 text-sm text-slate-500">
              Nothing here yet.{canEdit ? " Use “Upload asset” to add the first one." : ""}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
