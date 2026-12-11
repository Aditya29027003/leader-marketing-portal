import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import type { Asset, AssetVersion, Product } from "@/lib/types";
import { formatBytes, formatDate, typeLabel } from "@/lib/format";
import FileMark from "@/components/file-mark";
import { StatusText } from "@/components/asset-table";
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

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap gap-1.5 text-muted">
        <Link href={`/v/${vertical.slug}`} className="hover:text-ink">{vertical.name}</Link>
        <span aria-hidden>/</span>
        {product ? (
          <Link href={`/v/${vertical.slug}?product=${product.id}`} className="hover:text-ink">{product.name}</Link>
        ) : (
          <span>General</span>
        )}
      </nav>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold tracking-tight">{asset.title}</h1>
          <p className="mt-1 text-muted">
            {typeLabel(asset.asset_type)}, updated {formatDate(asset.updated_at)}{" "}
            <StatusText status={asset.status} expiresAt={asset.expires_at} />
          </p>
        </div>
        {current && (
          <a href={`/api/download/${current.id}`} className="btn-primary">
            Download {formatBytes(current.size_bytes)}
          </a>
        )}
      </div>

      {error && <p className="mb-5 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-red-800">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <div className="panel overflow-hidden">
            {previewUrl && mime.startsWith("image/") && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt={asset.title} className="max-h-[560px] w-full bg-canvas object-contain" />
            )}
            {previewUrl && mime.startsWith("video/") && <video src={previewUrl} controls className="max-h-[560px] w-full bg-black" />}
            {previewUrl && mime === "application/pdf" && <iframe src={previewUrl} className="h-[640px] w-full" title={asset.title} />}
            {!previewUrl && (
              <div className="flex h-56 flex-col items-center justify-center gap-3 bg-canvas text-muted">
                {current ? (
                  <>
                    <FileMark fileName={current.file_name} />
                    <span>No preview for this format. Download to open it.</span>
                  </>
                ) : (
                  <span>No file uploaded yet.</span>
                )}
              </div>
            )}
          </div>

          {asset.description && <p className="max-w-[70ch] whitespace-pre-wrap leading-relaxed">{asset.description}</p>}

          <section>
            <h2 className="mb-2 font-semibold">Version history</h2>
            {versions && versions.length > 0 ? (
              <div className="panel divide-y divide-line">
                {versions.map((v) => (
                  <div key={v.id} className="flex items-center gap-4 px-4 py-3">
                    <span className="w-8 shrink-0 font-medium text-muted">v{v.version_no}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate">
                        {v.file_name}
                        {v.id === current?.id && <span className="ml-2 text-[12px] text-accent">Current</span>}
                      </p>
                      <p className="truncate text-[12px] text-muted">
                        {nameOf(v.uploaded_by)}, {formatDate(v.created_at)}, {formatBytes(v.size_bytes)}
                        {v.notes && ` — ${v.notes}`}
                      </p>
                    </div>
                    <a href={`/api/download/${v.id}`} className="btn-secondary btn-sm shrink-0">Download</a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted">No versions yet.</p>
            )}
            {canEdit && <NewVersion assetId={asset.id} verticalId={asset.vertical_id} />}
          </section>
        </div>

        <aside className="space-y-4">
          <dl className="panel divide-y divide-line">
            <Detail label="Vertical" value={vertical.name} />
            <Detail label="Product" value={product?.name ?? "General"} />
            <Detail label="Type" value={typeLabel(asset.asset_type)} />
            <Detail label="Added by" value={nameOf(asset.created_by)} />
            <Detail label="Created" value={formatDate(asset.created_at)} />
            {asset.expires_at && <Detail label="Expires" value={formatDate(asset.expires_at)} />}
            {asset.tags.length > 0 && (
              <div className="px-4 py-3">
                <dt className="mb-1.5 text-[12px] text-muted">Tags</dt>
                <dd className="flex flex-wrap gap-1.5">
                  {asset.tags.map((t) => (
                    <Link
                      key={t}
                      href={`/search?q=${encodeURIComponent(t)}`}
                      className="rounded-[4px] border border-line px-1.5 py-0.5 text-[12px] text-muted hover:border-accent hover:text-accent"
                    >
                      {t}
                    </Link>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          {canEdit && (
            <div className="panel space-y-3 p-4">
              <AssetActions assetId={asset.id} status={asset.status} verticalSlug={vertical.slug} canManage={canManage} />
              <EditAsset asset={asset} products={products ?? []} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 px-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
