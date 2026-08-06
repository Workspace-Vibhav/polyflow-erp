import type { LucideIcon } from "lucide-react";

const tones = {
  blue: "bg-blue-50 text-blue-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "blue",
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: keyof typeof tones;
}) {
  return <div className="card p-5">
    <div className={`mb-4 inline-flex rounded-xl p-2.5 ${tones[tone]}`}><Icon size={20}/></div>
    <div className="text-xs font-black uppercase tracking-wide text-slate-500">{label}</div>
    <div className="mt-1 text-2xl font-black text-slate-950">{value}</div>
    {hint && <div className="mt-2 text-xs text-slate-500">{hint}</div>}
  </div>;
}
