export type VerticalRole = "owner" | "contributor";
export type AssetStatus = "draft" | "approved" | "archived";

export const ASSET_TYPES = [
  "brochure",
  "datasheet",
  "image",
  "video",
  "presentation",
  "certificate",
  "manual",
  "case_study",
  "other",
] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export type Vertical = { id: string; slug: string; name: string; description: string | null };
export type Product = { id: string; vertical_id: string; slug: string; name: string; description: string | null };
export type Profile = { id: string; email: string; full_name: string | null; is_admin: boolean };

export type AssetVersion = {
  id: string;
  asset_id: string;
  version_no: number;
  storage_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  notes: string | null;
  uploaded_by: string | null;
  created_at: string;
};

export type Asset = {
  id: string;
  vertical_id: string;
  product_id: string | null;
  title: string;
  description: string | null;
  asset_type: AssetType;
  status: AssetStatus;
  tags: string[];
  expires_at: string | null;
  current_version_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

// Shape returned by the standard asset list select (see ASSET_LIST_SELECT)
export type AssetListItem = Asset & {
  vertical: Pick<Vertical, "slug" | "name"> | null;
  product: Pick<Product, "name"> | null;
  current_version: Pick<AssetVersion, "file_name" | "mime_type" | "size_bytes" | "version_no"> | null;
};

export const ASSET_LIST_SELECT =
  "*, vertical:verticals(slug,name), product:products(name), current_version:asset_versions!assets_current_version_fk(file_name,mime_type,size_bytes,version_no)";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // free-tier storage limit
