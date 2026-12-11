import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import type { Asset, AssetVersion, Product } from "@/lib/types";
import { formatBytes, formatDate, typeLabel } from "@/lib/format";
import { StatusBadge } from "@/components/asset-card";
import AssetActions from "./asset-actions";
import EditAsset from "./edit-asset";
import NewVersion from "./new-version";

export default async function AssetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const s = await getSession();

  const { data: asset } = await s.supabase.from("assets").select("*").eq("id", id).is("deleted_at", null).maybeSingle<Asset>();
  if (!asset) notFound();
  const vertical = s.verticals.find((v) => v.id === asset.vertical_id)!;

  const [{ data: versions }, { data: products }, { data: people }] = await Promise.all([
    s.supabase.from("asset_versions").select("*").eq("asset_id", id).order("version_no", { ascending: false }).returns<AssetVersion[]>(),
    s.supabase.from("products").select("*").eq("vertical_id", asset.vertical_id).order("name").returns<Product[]>(),
    s.supabase.from("profiles").select("id,full_name,email"),
  ]);
  const nameOf = (uid: string | null) => {
    const p = people?.find((x) => x.id === uid);
    return p?.full_name || p?.email || "Unknown";
  };
  const product = products?.find((p) => p.id === asset.product_id);
  const current = versions?.find((v) => v.id === asset.current_version_id) ?? versions?.[0];
  const canEdit = s.canEdit(asset.vertical_id);
  const canManage = s.canManage(asset.vertical_id);

  let previewUrl: string | null = null;
  const mime = current?.mime_type ?? "";
  if (current && (mime.startsWith("image/") || mime.startsWith("video/") || mime === "application/pdf")) {
    const { data } = await s.supabase.storage.from("assets").createSignedUrl(current.storage_path, 60 * 60);
    previewUrl = data?.signedUrl ?? null;
  }
  const expired = asset.expires_at && new Date(asset.expires_at) < new Date();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-slate-500">
          <Link href={`/v/${vertical.slug}`} className="hover:text-brand-700">{vertical.name}</Link>
          {product && (
            <>
              {" / "}
              <Link href={`/v/${vertical.slug}?product=${product.id}`} className="hover:text-brand-700">{product.name}</Link>
            </>
          )}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{asset.title}</h1>
          <StatusBadge status={asset.status} />
          {expired && <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700">expired</span>}
        </div>
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card overflow-hidden">
            {previewUrl && mime.startsWith("image/") && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt={asset.title} className="max-h-[520px] w-full bg-slate-100 object-contain" />
            )}
            {previewUrl && mime.startsWith("video/") && (
              <video src={previewUrl} controls className="max-h-[520px] w-full bg-black" />
            )}
            {previewUrl && mime === "application/pdf" && (
              <iframe src={previewUrl} className="h-[620px] w-full" title={asset.title} />
            )}
            {!previewUrl && (
              <div className="flex h-48 items-center justify-center bg-slate-50 text-sm text-slate-400">
                {current ? "No preview for this file type: download to open" : "No file uploaded yet"}
              </div>
            )}
          </div>

          {asset.description && (
            <div className="card p-5">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Description</h2>
              <p className="whitespace-pre-wrap text-sm">{asset.description}</p>
            </div>
          )}

          <div className="card p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Versions</h2>
            {versions && versions.length > 0 ? (
              <ul className="divide-y divide-slate-100">
                {versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        v{v.version_no} · {v.file_name}
                        {v.id === current?.id && <span className="ml-2 text-xs text-green-700">current</span>}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatBytes(v.size_bytes)} · {nameOf(v.uploaded_by)} · {formatDate(v.created_at)}
                        {v.notes && ` · ${v.notes}`}
                      </p>
                    </div>
                    <a href={`/api/download/${v.id}`} className="btn-secondary shrink-0">Download</a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No files yet.</p>
            )}
            {canEdit && <NewVersion assetId={asset.id} verticalId={asset.vertical_id} />}
          </div>
        </div>

        <aside className="space-y-4">
          {current && (
            <a href={`/api/download/${current.id}`} className="btn-primary w-full py-3">
              Download {current.file_name.split(".").pop()?.toUpperCase()} · {formatBytes(current.size_bytes)}
            </a>
          )}
          <div className="card space-y-3 p-5 text-sm">
            <Row label="Type" value={typeLabel(asset.asset_type)} />
            <Row label="Vertical" value={vertical.name} />
            <Row label="Product" value={product?.name ?? "General"} />
            <Row label="Added by" value={nameOf(asset.created_by)} />
            <Row label="Updated" value={formatDate(asset.updated_at)} />
            {asset.expires_at && <Row label="Expires" value={formatDate(asset.expires_at)} />}
            {asset.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {asset.tags.map((t) => (
                  <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 hover:bg-brand-50">
                    #{t}
                  </Link>
                ))}
              </div>
            )}
          </div>
          {canEdit && (
            <div className="card space-y-3 p-5">
              <AssetActions assetId={asset.id} status={asset.status} verticalSlug={vertical.slug} canManage={canManage} />
              <EditAsset asset={asset} products={products ?? []} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
