"use client";

import ActionButton from "@/components/action-button";
import { setAssetStatus, trashAsset } from "../../actions";
import type { AssetStatus } from "@/lib/types";

export default function AssetActions({
  assetId,
  status,
  verticalSlug,
  canManage,
}: {
  assetId: string;
  status: AssetStatus;
  verticalSlug: string;
  canManage: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {canManage && status !== "approved" && (
        <ActionButton className="btn-primary" action={() => setAssetStatus(assetId, "approved")}>
          Approve
        </ActionButton>
      )}
      {canManage && status === "approved" && (
        <ActionButton action={() => setAssetStatus(assetId, "draft")}>Back to draft</ActionButton>
      )}
      {canManage && status !== "archived" && (
        <ActionButton action={() => setAssetStatus(assetId, "archived")}>Archive</ActionButton>
      )}
      <ActionButton
        className="btn-danger"
        confirm="Move this asset to the trash? The vertical owner can restore it."
        action={() => trashAsset(assetId, verticalSlug)}
      >
        Move to trash
      </ActionButton>
    </div>
  );
}
