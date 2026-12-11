"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/(app)/actions";

/** Button that runs a server action, optionally confirms first, and shows any error inline. */
export default function ActionButton({
  action,
  children,
  className = "btn-secondary",
  confirm,
}: {
  action: () => Promise<ActionResult | void>;
  children: React.ReactNode;
  className?: string;
  confirm?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        className={className}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const res = await action();
            if (res?.error) setError(res.error);
          });
        }}
      >
        {pending ? "Working…" : children}
      </button>
      {error && <span className="mt-1 text-[12px] text-red-700">{error}</span>}
    </span>
  );
}
