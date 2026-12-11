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
    <div>
      <div className="mb-6">
        <h1 className="text-[22px] font-semibold tracking-tight">Members</h1>
        <p className="mt-1 max-w-[70ch] text-muted">
          Everyone with a company account can view and download approved files. Contributors can also upload and edit; owners approve
          files and manage this list.
        </p>
      </div>
      {manageable.length === 0 && <div className="panel px-5 py-10 text-center text-muted">You don&apos;t own any verticals.</div>}
      <div className="space-y-8">
        {manageable.map((v) => {
          const rows = (members ?? []).filter((m) => m.vertical_id === v.id);
          return (
            <section key={v.id}>
              <h2 className="mb-2 font-semibold">{v.name}</h2>
              <div className="panel divide-y divide-line">
                {rows.length === 0 && <p className="px-4 py-3 text-muted">No owners or contributors yet.</p>}
                {rows.map((m) => (
                  <div key={m.user_id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{m.profile?.full_name || m.profile?.email}</p>
                      <p className="truncate text-[12px] text-muted">{m.profile?.email}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="capitalize text-muted">{m.role}</span>
                      <ActionButton
                        className="btn-secondary btn-sm"
                        confirm={`Remove ${m.profile?.email} from ${v.name}? They'll keep view access.`}
                        action={removeMember.bind(null, v.id, m.user_id)}
                      >
                        Remove
                      </ActionButton>
                    </div>
                  </div>
                ))}
                <div className="px-4 py-3">
                  <AddMemberForm verticalId={v.id} />
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
