import { getSession } from "@/lib/session";
import type { Profile, VerticalRole } from "@/lib/types";
import ActionButton from "@/components/action-button";
import { removeMember } from "../actions";
import AddMemberForm from "./add-member-form";

type MemberRow = { vertical_id: string; user_id: string; role: VerticalRole; profile: Pick<Profile, "email" | "full_name"> | null };

export default async function MembersPage() {
  const s = await getSession();
  const manageable = s.verticals.filter((v) => s.canManage(v.id));

  const { data: members } = await s.supabase
    .from("vertical_members")
    .select("vertical_id,user_id,role,profile:profiles!vertical_members_user_id_fkey(email,full_name)")
    .returns<MemberRow[]>();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Members</h1>
        <p className="text-sm text-slate-500">
          Everyone with a company account can view approved assets. Add people here to let them upload (Contributor) or run the vertical (Owner).
        </p>
      </div>
      {manageable.length === 0 && <p className="card p-6 text-sm text-slate-500">You don&apos;t own any verticals.</p>}
      {manageable.map((v) => {
        const rows = (members ?? []).filter((m) => m.vertical_id === v.id);
        return (
          <section key={v.id} className="card p-5">
            <h2 className="mb-3 font-semibold">{v.name}</h2>
            {rows.length === 0 ? (
              <p className="mb-3 text-sm text-slate-500">No owners or contributors yet.</p>
            ) : (
              <ul className="mb-4 divide-y divide-slate-100">
                {rows.map((m) => (
                  <li key={m.user_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <div>
                      <p className="font-medium">{m.profile?.full_name || m.profile?.email}</p>
                      <p className="text-xs text-slate-500">{m.profile?.email}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-medium capitalize text-brand-700">{m.role}</span>
                      <ActionButton
                        className="btn-danger px-2 py-1 text-xs"
                        confirm={`Remove ${m.profile?.email} from ${v.name}? They'll go back to view-only.`}
                        action={removeMember.bind(null, v.id, m.user_id)}
                      >
                        Remove
                      </ActionButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <AddMemberForm verticalId={v.id} />
          </section>
        );
      })}
    </div>
  );
}
