// Small extension mark, coloured by format family so a list can be scanned by eye.
const FAMILY: Record<string, string> = {
  pdf: "text-[#B42318] border-[#F2C9C4]",
  ppt: "text-[#B54708] border-[#F5D4B3]",
  pptx: "text-[#B54708] border-[#F5D4B3]",
  key: "text-[#B54708] border-[#F5D4B3]",
  doc: "text-[#1F4FB0] border-[#C7D5F2]",
  docx: "text-[#1F4FB0] border-[#C7D5F2]",
  xls: "text-[#1E6B3A] border-[#C3E0CC]",
  xlsx: "text-[#1E6B3A] border-[#C3E0CC]",
  csv: "text-[#1E6B3A] border-[#C3E0CC]",
  mp4: "text-[#5B3BA8] border-[#D8CDEF]",
  mov: "text-[#5B3BA8] border-[#D8CDEF]",
  webm: "text-[#5B3BA8] border-[#D8CDEF]",
  jpg: "text-[#0E6B67] border-[#BFDCD9]",
  jpeg: "text-[#0E6B67] border-[#BFDCD9]",
  png: "text-[#0E6B67] border-[#BFDCD9]",
  webp: "text-[#0E6B67] border-[#BFDCD9]",
  svg: "text-[#0E6B67] border-[#BFDCD9]",
};

export function extOf(fileName: string | null | undefined) {
  if (!fileName || !fileName.includes(".")) return "";
  return fileName.split(".").pop()!.toLowerCase().slice(0, 4);
}

export default function FileMark({ fileName }: { fileName: string | null | undefined }) {
  const ext = extOf(fileName);
  return (
    <span
      className={`inline-flex h-5 w-11 shrink-0 items-center justify-center rounded-[4px] border bg-white text-[10px] font-semibold uppercase tracking-wide ${
        FAMILY[ext] ?? "border-line text-faint"
      }`}
      aria-label={ext ? `${ext} file` : "no file"}
    >
      {ext || "none"}
    </span>
  );
}
