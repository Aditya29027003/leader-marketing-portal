import { Suspense } from "react";
import { getSession } from "@/lib/session";
import SearchBox from "@/components/search-box";
import SideNav from "@/components/side-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const managesAny = s.isAdmin || [...s.roles.values()].includes("owner");

  const { data: rows } = await s.supabase.from("assets").select("vertical_id").is("deleted_at", null).eq("status", "approved");
  const counts: Record<string, number> = {};
  (rows ?? []).forEach((r) => (counts[r.vertical_id] = (counts[r.vertical_id] ?? 0) + 1));

  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_1fr]">
      <SideNav
        verticals={s.verticals.map((v) => ({ slug: v.slug, name: v.name, count: counts[v.id] ?? 0 }))}
        managesAny={managesAny}
        user={{ name: s.profile?.full_name || s.profile?.email || "", email: s.profile?.email ?? "", isAdmin: s.isAdmin }}
      />
      <div className="min-w-0">
        <header className="sticky top-0 z-10 border-b border-line bg-white">
          <div className="mx-auto flex h-14 max-w-6xl items-center px-6">
            <Suspense>
              <SearchBox />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
      </div>
    </div>
  );
}
