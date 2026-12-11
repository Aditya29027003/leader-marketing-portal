"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { slug: string; name: string; count: number };

export default function SideNav({
  verticals,
  managesAny,
  user,
}: {
  verticals: Item[];
  managesAny: boolean;
  user: { name: string; email: string; isAdmin: boolean };
}) {
  const path = usePathname();
  const link = (href: string, active: boolean) =>
    `flex h-8 items-center justify-between rounded-[6px] px-2.5 ${
      active ? "bg-accent-soft font-medium text-accent" : "text-ink hover:bg-canvas"
    }`;

  return (
    <aside className="border-b border-line bg-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:border-b-0 md:border-r">
      <div className="flex h-14 items-center px-5">
        <Link href="/" className="font-semibold tracking-tight">
          Leader Marketing
        </Link>
      </div>

      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-y-auto md:pb-0">
        <Link href="/" className={`${link("/", path === "/")} shrink-0`}>
          All files
        </Link>
        <p className="mt-4 hidden px-2.5 pb-1 text-[12px] text-muted md:block">Verticals</p>
        {verticals.map((v) => {
          const active = path.startsWith(`/v/${v.slug}`);
          return (
            <Link key={v.slug} href={`/v/${v.slug}`} className={`${link(`/v/${v.slug}`, active)} shrink-0 gap-3`}>
              <span className="truncate">{v.name}</span>
              <span className={`hidden text-[12px] md:inline ${active ? "text-accent" : "text-faint"}`}>{v.count}</span>
            </Link>
          );
        })}
        {managesAny && (
          <>
            <p className="mt-4 hidden px-2.5 pb-1 text-[12px] text-muted md:block">Manage</p>
            <Link href="/members" className={`${link("/members", path === "/members")} shrink-0`}>
              Members
            </Link>
            <Link href="/trash" className={`${link("/trash", path === "/trash")} shrink-0`}>
              Trash
            </Link>
          </>
        )}
        <form action="/auth/signout" method="post" className="shrink-0 md:hidden">
          <button className={link("", false)}>Sign out</button>
        </form>
      </nav>

      <div className="hidden border-t border-line px-5 py-4 md:block">
        <p className="truncate font-medium">{user.name}</p>
        <p className="truncate text-[12px] text-muted">
          {user.isAdmin ? "Admin" : user.email}
        </p>
        <form action="/auth/signout" method="post" className="mt-2">
          <button className="text-[12px] text-muted hover:text-ink">Sign out</button>
        </form>
      </div>
    </aside>
  );
}
