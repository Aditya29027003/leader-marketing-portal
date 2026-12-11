import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-[18px] font-semibold">This file isn&apos;t available</h1>
      <p className="max-w-sm text-muted">It may have been moved to the trash, or you may not have access to it.</p>
      <Link href="/" className="btn-secondary">Back to all files</Link>
    </main>
  );
}
