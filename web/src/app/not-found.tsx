import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">Not found</h1>
      <p className="text-sm text-slate-500">This asset doesn&apos;t exist, was moved to the trash, or you don&apos;t have access.</p>
      <Link href="/" className="btn-secondary">Go home</Link>
    </main>
  );
}
