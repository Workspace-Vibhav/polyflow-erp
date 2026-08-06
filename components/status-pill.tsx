const tone: Record<string, string> = {
  RUNNING: "bg-emerald-100 text-emerald-800",
  ACTIVE: "bg-emerald-100 text-emerald-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  POSTED: "bg-emerald-100 text-emerald-800",
  SENT: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-emerald-100 text-emerald-800",
  FROZEN: "bg-blue-100 text-blue-800",
  OPEN: "bg-blue-100 text-blue-800",
  GENERATED: "bg-violet-100 text-violet-800",
  PARTIALLY_RECEIVED: "bg-amber-100 text-amber-800",
  QUOTATIONS_RECEIVED: "bg-amber-100 text-amber-800",
  QUEUED: "bg-amber-100 text-amber-800",
  DRAFT: "bg-slate-200 text-slate-700",
  STOPPED: "bg-red-100 text-red-800",
  FAILED: "bg-red-100 text-red-800",
  CANCELLED: "bg-red-100 text-red-800",
};

export function StatusPill({ status }: { status: string }) {
  const label = status.replaceAll("_", " ");
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${tone[status] || "bg-slate-100 text-slate-700"}`}>{label}</span>;
}
