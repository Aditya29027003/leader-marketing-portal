import { getSession } from "@/lib/session";
import type { Asset } from "@/lib/types";
import { formatDate } from "@/lib/format";
import ActionButton from "@/components/action-button";
import { deleteAssetForever, restoreAsset } from "../actions";

export default async function TrashPage() {
  const s = await getSession();
  // RLS only returns trashed rows from verticals this user owns (or all, for admins).
  const { data: trashed } = await s.supabase
    .from("assets")
    .select("*")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .returns<Asset[]>();

  const verticalName = (id: string) => s.verticals.find((v) => v.id === id)?.name ?? "";

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-[22px] font-semibold tracking-tight">Trash</h1>
        <p className="mt-1 text-muted">Files removed from verticals you own. Restore them, or delete them and their versions permanently.</p>
      </div>
      {!trashed?.length ? (
        <div className="panel px-5 py-10 text-center text-muted">Trash is empty.</div>
      ) : (
        <div className="panel divide-y divide-line">
          {trashed.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{a.title}</p>
                <p className="text-[12px] text-muted">
                  {verticalName(a.vertical_id)}, trashed {formatDate(a.deleted_at)}
                </p>
              </div>
              <div className="flex gap-2">
                <ActionButton className="btn-secondary btn-sm" action={restoreAsset.bind(null, a.id)}>
                  Restore
                </ActionButton>
                <ActionButton
                  className="btn-danger btn-sm"
                  confirm={`Permanently delete "${a.title}" and every version of it? This can't be undone.`}
                  action={deleteAssetForever.bind(null, a.id)}
                >
                  Delete permanently
                </ActionButton>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
