import Link from "next/link";
import type { AssetListItem } from "@/lib/types";
import { formatBytes, formatDate, typeLabel } from "@/lib/format";
import FileMark from "./file-mark";

export function StatusText({ status, expiresAt }: { status: string; expiresAt?: string | null }) {
  if (expiresAt && new Date(expiresAt) < new Date()) return <span className="text-red-700">Expired</span>;
  if (status === "draft") return <span className="text-[#B54708]">Draft</span>;
  if (status === "archived") return <span className="text-faint">Archived</span>;
  return null;
}

export default function AssetTable({
  assets,
  showVertical = false,
  empty,
}: {
  assets: AssetListItem[];
  showVertical?: boolean;
  empty: React.ReactNode;
}) {
  if (assets.length === 0) return <div className="panel px-5 py-10 text-center text-muted">{empty}</div>;

  return (
    <div className="panel overflow-hidden">
      <table className="w-full table-fixed border-collapse text-left">
        <thead>
          <tr className="border-b border-line text-[12px] text-muted">
            <th className="py-2.5 pl-4 pr-3 font-medium">Name</th>
            <th className="hidden w-44 px-3 font-medium md:table-cell">{showVertical ? "Vertical" : "Product"}</th>
            <th className="hidden w-32 px-3 font-medium lg:table-cell">Type</th>
            <th className="hidden w-24 px-3 text-right font-medium sm:table-cell">Size</th>
            <th className="w-28 px-3 pr-4 text-right font-medium">Updated</th>
          </tr>
        </thead>
        <tbody>
          {assets.map((a) => (
            <tr key={a.id} className="group relative border-b border-line last:border-0 hover:bg-canvas">
              <td className="py-3 pl-4 pr-3">
                <div className="flex items-center gap-3">
                  <FileMark fileName={a.current_version?.file_name} />
                  <div className="min-w-0">
                    <Link
                      href={`/assets/${a.id}`}
                      className="block truncate font-medium text-ink after:absolute after:inset-0 group-hover:text-accent"
                    >
                      {a.title}
                    </Link>
                    <p className="truncate text-[12px] text-muted md:hidden">
                      {showVertical ? a.vertical?.name : a.product?.name ?? "General"}
                    </p>
                  </div>
                  <span className="ml-auto shrink-0 text-[12px]">
                    <StatusText status={a.status} expiresAt={a.expires_at} />
                  </span>
                </div>
              </td>
              <td className="hidden truncate px-3 text-muted md:table-cell">
                {showVertical ? a.vertical?.name : a.product?.name ?? "General"}
              </td>
              <td className="hidden truncate px-3 text-muted lg:table-cell">{typeLabel(a.asset_type)}</td>
              <td className="hidden px-3 text-right text-muted sm:table-cell">{formatBytes(a.current_version?.size_bytes) || "—"}</td>
              <td className="whitespace-nowrap px-3 pr-4 text-right text-muted">{formatDate(a.updated_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
