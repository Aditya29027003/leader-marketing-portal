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
    <div className="space-y-2">
      {!canManage && status === "draft" && (
        <p className="text-[12px] text-muted">Waiting for the vertical owner to approve. Only you and other editors can see it.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {canManage && status !== "approved" && (
          <ActionButton className="btn-primary btn-sm" action={() => setAssetStatus(assetId, "approved")}>
            Approve
          </ActionButton>
        )}
        {canManage && status === "approved" && (
          <ActionButton className="btn-secondary btn-sm" action={() => setAssetStatus(assetId, "draft")}>
            Unpublish
          </ActionButton>
        )}
        {canManage && status !== "archived" && (
          <ActionButton className="btn-secondary btn-sm" action={() => setAssetStatus(assetId, "archived")}>
            Archive
          </ActionButton>
        )}
        <ActionButton
          className="btn-danger btn-sm"
          confirm="Move this file to the trash? The vertical owner can restore it."
          action={() => trashAsset(assetId, verticalSlug)}
        >
          Move to trash
        </ActionButton>
      </div>
    </div>
  );
}
