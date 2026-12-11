import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { ASSET_LIST_SELECT, ASSET_TYPES, type AssetListItem, type Product } from "@/lib/types";
import { typeLabel } from "@/lib/format";
import AssetTable from "@/components/asset-table";
import FilterSelect from "@/components/filter-select";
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
    Object.entries({ product, type, status, ...patch }).forEach(([k, v]) => v && p.set(k, v));
    const qs = p.toString();
    return `/v/${slug}${qs ? `?${qs}` : ""}`;
  };
  const tab = (active: boolean) =>
    `-mb-px shrink-0 border-b-2 px-1 pb-2.5 ${active ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink"}`;
  const role = s.roleLabel(vertical.id);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">{vertical.name}</h1>
          <p className="mt-1 text-muted">
            {role === "Viewer" ? "You can view and download approved files." : `You're ${role === "Admin" ? "an admin" : `a ${role.toLowerCase()}`} here.`}
          </p>
        </div>
        {canEdit && (
          <Link href={`/v/${slug}/upload${product && product !== "none" ? `?product=${product}` : ""}`} className="btn-primary">
            Upload file
          </Link>
        )}
      </div>

      <div className="mb-4 flex items-end gap-5 overflow-x-auto border-b border-line">
        <Link href={href({ product: undefined })} className={tab(!product)}>All products</Link>
        {(products ?? []).map((p) => (
          <Link key={p.id} href={href({ product: p.id })} className={tab(product === p.id)}>
            {p.name}
          </Link>
        ))}
        <Link href={href({ product: "none" })} className={tab(product === "none")}>General</Link>
        {canEdit && <NewProductForm verticalId={vertical.id} />}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <FilterSelect
          param="type"
          value={type}
          label="Type"
          options={[{ value: "", label: "All types" }, ...ASSET_TYPES.map((t) => ({ value: t, label: typeLabel(t) }))]}
        />
        {canEdit && (
          <FilterSelect
            param="status"
            value={status}
            label="Status"
            options={[
              { value: "", label: "Any status" },
              { value: "draft", label: "Drafts" },
              { value: "approved", label: "Approved" },
              { value: "archived", label: "Archived" },
            ]}
          />
        )}
      </div>

      <AssetTable
        assets={assets ?? []}
        empty={
          canEdit ? (
            <>No files match. <Link href={`/v/${slug}/upload`} className="text-accent underline-offset-2 hover:underline">Upload one</Link></>
          ) : (
            "No files match these filters."
          )
        }
      />
    </div>
  );
}
