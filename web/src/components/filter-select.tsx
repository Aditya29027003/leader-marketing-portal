"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export default function FilterSelect({
  param,
  value,
  label,
  options,
}: {
  param: string;
  value?: string;
  label: string;
  options: { value: string; label: string }[];
}) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <label className="inline-flex items-center">
      <span className="sr-only">{label}</span>
      <select
        className="input w-auto pr-8"
        value={value ?? ""}
        onChange={(e) => {
          const p = new URLSearchParams(params.toString());
          if (e.target.value) p.set(param, e.target.value);
          else p.delete(param);
          const qs = p.toString();
          router.push(`${path}${qs ? `?${qs}` : ""}`);
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
