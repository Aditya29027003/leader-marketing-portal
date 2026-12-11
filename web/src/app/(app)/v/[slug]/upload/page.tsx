import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import type { Product } from "@/lib/types";
import UploadForm from "./upload-form";

export default async function UploadPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ product?: string }>;
}) {
  const { slug } = await params;
  const { product } = await searchParams;
  const s = await getSession();
  const vertical = s.verticals.find((v) => v.slug === slug);
  if (!vertical) notFound();

  if (!s.canEdit(vertical.id)) {
    return (
      <div className="panel max-w-lg p-6">
        <h1 className="text-[17px] font-semibold">You can&apos;t upload to {vertical.name}</h1>
        <p className="mt-2 text-muted">Ask the {vertical.name} marketing owner to add you as a contributor.</p>
        <Link href={`/v/${slug}`} className="btn-secondary mt-4">Back to {vertical.name}</Link>
      </div>
    );
  }

  const { data: products } = await s.supabase
    .from("products")
    .select("*")
    .eq("vertical_id", vertical.id)
    .order("name")
    .returns<Product[]>();

  return (
    <div className="max-w-2xl">
      <nav aria-label="Breadcrumb" className="mb-3 text-muted">
        <Link href={`/v/${slug}`} className="hover:text-ink">{vertical.name}</Link>
      </nav>
      <h1 className="mb-6 text-[22px] font-semibold tracking-tight">Upload file</h1>
      <UploadForm
        vertical={{ id: vertical.id, slug: vertical.slug, name: vertical.name }}
        products={products ?? []}
        defaultProduct={product}
        canApprove={s.canManage(vertical.id)}
      />
    </div>
  );
}
