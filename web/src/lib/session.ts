import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Vertical, VerticalRole } from "@/lib/types";

/** Per-request session: user, profile, their vertical roles, all verticals. Deduped with React cache. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: memberships }, { data: verticals }] = await Promise.all([
    supabase.from("profiles").select("id,email,full_name,is_admin").eq("id", user.id).single<Profile>(),
    supabase.from("vertical_members").select("vertical_id,role").eq("user_id", user.id),
    supabase.from("verticals").select("id,slug,name,description").order("name").returns<Vertical[]>(),
  ]);

  const roles = new Map<string, VerticalRole>(
    (memberships ?? []).map((m) => [m.vertical_id as string, m.role as VerticalRole]),
  );
  const isAdmin = !!profile?.is_admin;

  return {
    supabase,
    user,
    profile,
    isAdmin,
    verticals: verticals ?? [],
    roles,
    canEdit: (verticalId: string) => isAdmin || roles.has(verticalId),
    canManage: (verticalId: string) => isAdmin || roles.get(verticalId) === "owner",
    roleLabel: (verticalId: string) =>
      isAdmin ? "Admin" : roles.get(verticalId) === "owner" ? "Owner" : roles.has(verticalId) ? "Contributor" : "Viewer",
  };
});

export type Session = Awaited<ReturnType<typeof getSession>>;
