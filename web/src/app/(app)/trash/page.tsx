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
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Trash</h1>
        <p className="text-sm text-slate-500">Trashed assets from verticals you own. Restore them, or delete permanently (files included).</p>
      </div>
      {!trashed?.length ? (
        <p className="card p-6 text-sm text-slate-500">Trash is empty.</p>
      ) : (
        <ul className="card divide-y divide-slate-100">
          {trashed.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium">{a.title}</p>
                <p className="text-xs text-slate-500">
                  {verticalName(a.vertical_id)} · trashed {formatDate(a.deleted_at)}
                </p>
              </div>
              <div className="flex gap-2">
                <ActionButton action={restoreAsset.bind(null, a.id)}>Restore</ActionButton>
                <ActionButton
                  className="btn-danger"
                  confirm={`Permanently delete "${a.title}" and all its files? This can't be undone.`}
                  action={deleteAssetForever.bind(null, a.id)}
                >
                  Delete forever
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
