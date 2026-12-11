import Link from "next/link";
import type { AssetListItem } from "@/lib/types";
import { formatBytes, formatDate, typeLabel } from "@/lib/format";

const STATUS_STYLE: Record<string, string> = {
  draft: "bg-amber-50 text-amber-700",
  approved: "bg-green-50 text-green-700",
  archived: "bg-slate-100 text-slate-600",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? ""}`}>{status}</span>;
}

function fileIcon(mime: string | null | undefined) {
  if (!mime) return "FILE";
  if (mime.startsWith("image/")) return "IMG";
  if (mime.startsWith("video/")) return "VID";
  if (mime === "application/pdf") return "PDF";
  if (mime.includes("presentation") || mime.includes("powerpoint")) return "PPT";
  if (mime.includes("word")) return "DOC";
  return "FILE";
}

export default function AssetCard({ asset, showVertical = false }: { asset: AssetListItem; showVertical?: boolean }) {
  const expired = asset.expires_at && new Date(asset.expires_at) < new Date();
  return (
    <Link href={`/assets/${asset.id}`} className="card group flex gap-3 p-4 transition hover:border-brand-600 hover:shadow-sm">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">
        {fileIcon(asset.current_version?.mime_type)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate font-medium group-hover:text-brand-700">{asset.title}</h3>
          {asset.status !== "approved" && <StatusBadge status={asset.status} />}
        </div>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {typeLabel(asset.asset_type)}
          {asset.product && ` · ${asset.product.name}`}
          {showVertical && asset.vertical && ` · ${asset.vertical.name}`}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {asset.current_version
            ? `v${asset.current_version.version_no} · ${formatBytes(asset.current_version.size_bytes)}`
            : "No file yet"}
          {" · "}
          {formatDate(asset.updated_at)}
          {expired && <span className="ml-1 font-medium text-red-600">· expired</span>}
        </p>
      </div>
    </Link>
  );
}
