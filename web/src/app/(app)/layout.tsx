import Link from "next/link";
import { Suspense } from "react";
import { getSession } from "@/lib/session";
import SearchBox from "@/components/search-box";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  const managesAny = s.isAdmin || [...s.roles.values()].includes("owner");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <Link href="/" className="shrink-0 font-semibold text-brand-900">
            Leader <span className="text-brand-600">Marketing</span>
          </Link>
          <div className="hidden flex-1 md:block">
            <Suspense><SearchBox /></Suspense>
          </div>
          <nav className="ml-auto flex items-center gap-1 text-sm">
            {managesAny && (
              <>
                <Link href="/members" className="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100">
                  Members
                </Link>
                <Link href="/trash" className="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100">
                  Trash
                </Link>
              </>
            )}
            <span className="hidden px-2 text-slate-500 sm:inline" title={s.profile?.email}>
              {s.profile?.full_name || s.profile?.email}
              {s.isAdmin && <span className="ml-1 rounded bg-brand-50 px-1.5 py-0.5 text-xs text-brand-700">Admin</span>}
            </span>
            <form action="/auth/signout" method="post">
              <button className="rounded-lg px-3 py-2 text-slate-600 hover:bg-slate-100">Sign out</button>
            </form>
          </nav>
        </div>
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 text-sm">
          {s.verticals.map((v) => (
            <Link
              key={v.id}
              href={`/v/${v.slug}`}
              className="whitespace-nowrap rounded-full px-3 py-1 text-slate-600 hover:bg-brand-50 hover:text-brand-700"
            >
              {v.name}
            </Link>
          ))}
        </div>
        <div className="px-4 pb-3 md:hidden">
          <Suspense><SearchBox /></Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
