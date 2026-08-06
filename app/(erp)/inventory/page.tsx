"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
import { Warehouse, Boxes, PackageCheck, RefreshCw, Download } from "@/components/icons";
import { formatNumber } from "@/lib/format";

type RackSlot = {
  id: string;
  code: string;
  bayNo: number;
  levelNo: number;
  rack: { id: string; code: string; name: string; zone: string; aisle: string };
};

type Lot = {
  id: string;
  itemType: "RAW_MATERIAL" | "WIP" | "FINISHED_GOODS";
  itemName: string;
  location: string;
  quantityKg: number;
  batchLot: string;
  receivedAt: string;
  updatedAt: string;
  ageDays?: number;
  ageBucket?: string;
  gradeCode?: string;
  material?: { code: string; name: string };
  rackSlot?: RackSlot | null;
};

type Movement = {
  id: string;
  movementType: string;
  quantityKg: number;
  reason?: string;
  createdAt: string;
  inventoryLot: { itemName: string; batchLot: string };
};

const buckets = [
  { label: "0–30 days", min: 0, max: 30, color: "bg-emerald-500" },
  { label: "31–60 days", min: 31, max: 60, color: "bg-lime-500" },
  { label: "61–90 days", min: 61, max: 90, color: "bg-amber-400" },
  { label: "91–120 days", min: 91, max: 120, color: "bg-orange-500" },
  { label: "121–180 days", min: 121, max: 180, color: "bg-rose-500" },
  { label: ">180 days", min: 181, max: Number.POSITIVE_INFINITY, color: "bg-red-700" },
] as const;

const itemTypes = [
  { key: "RAW_MATERIAL", label: "Raw Material", short: "RM" },
  { key: "WIP", label: "WIP / Intermediate", short: "WIP" },
  { key: "FINISHED_GOODS", label: "Finished Goods", short: "FG" },
] as const;

function ageDays(lot: Lot) {
  if (typeof lot.ageDays === "number") return lot.ageDays;
  const received = new Date(lot.receivedAt || lot.updatedAt).getTime();
  return Math.max(0, Math.floor((Date.now() - received) / 86_400_000));
}

function AgingCard({ type, lots }: { type: typeof itemTypes[number]; lots: Lot[] }) {
  const typedLots = lots.filter((lot) => lot.itemType === type.key && lot.quantityKg > 0);
  const total = typedLots.reduce((sum, lot) => sum + lot.quantityKg, 0);
  const results = buckets.map((bucket) => {
    const matches = typedLots.filter((lot) => {
      const days = ageDays(lot);
      return days >= bucket.min && days <= bucket.max;
    });
    return {
      ...bucket,
      quantityKg: matches.reduce((sum, lot) => sum + lot.quantityKg, 0),
      lotCount: matches.length,
    };
  });

  return <section className="card overflow-hidden">
    <div className="flex items-start justify-between border-b border-slate-100 p-5">
      <div>
        <div className="text-xs font-black uppercase tracking-[0.16em] text-slate-400">{type.short} stock aging</div>
        <h3 className="mt-1 font-black text-slate-900">{type.label}</h3>
      </div>
      <div className="text-right">
        <div className="text-lg font-black text-slate-900">{formatNumber(total / 1000)} T</div>
        <div className="text-[11px] text-slate-500">{typedLots.length} active lots</div>
      </div>
    </div>
    <div className="p-5">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100" aria-label={`${type.label} aging distribution`}>
        {results.map((bucket) => bucket.quantityKg > 0 && <div
          key={bucket.label}
          className={bucket.color}
          style={{ width: `${Math.max(1.5, (bucket.quantityKg / Math.max(total, 1)) * 100)}%` }}
          title={`${bucket.label}: ${formatNumber(bucket.quantityKg)} kg`}
        />)}
      </div>
      <div className="mt-4 space-y-2.5">
        {results.map((bucket) => <div className="grid grid-cols-[12px_1fr_auto] items-center gap-2 text-xs" key={bucket.label}>
          <span className={`h-2.5 w-2.5 rounded-full ${bucket.color}`}/>
          <span className="font-semibold text-slate-600">{bucket.label}<span className="ml-1 text-slate-400">({bucket.lotCount})</span></span>
          <span className="font-black text-slate-800">{formatNumber(bucket.quantityKg)} kg</span>
        </div>)}
      </div>
    </div>
  </section>;
}

export default function InventoryPage() {
  const [lots, setLots] = useState<Lot[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/inventory", { cache: "no-store" });
      const data = await response.json() as any;
      if (!response.ok) throw new Error(data.error || "Inventory could not be loaded");
      setLots(data.lots || []);
      setMovements(data.movements || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inventory could not be loaded");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const activeLots = useMemo(() => lots.filter((lot) => lot.quantityKg > 0), [lots]);
  const totals = useMemo(() => ({
    RAW_MATERIAL: activeLots.filter((lot) => lot.itemType === "RAW_MATERIAL").reduce((sum, lot) => sum + lot.quantityKg, 0),
    WIP: activeLots.filter((lot) => lot.itemType === "WIP").reduce((sum, lot) => sum + lot.quantityKg, 0),
    FINISHED_GOODS: activeLots.filter((lot) => lot.itemType === "FINISHED_GOODS").reduce((sum, lot) => sum + lot.quantityKg, 0),
  }), [activeLots]);

  return <>
    <PageHeader
      title="Inventory Management"
      description="Live stock by material, batch, age, and exact warehouse rack location."
      actions={<>
        <Link className="btn-primary" href="/inventory-visualization"><Warehouse size={15} className="mr-2"/>Warehouse Racks</Link>
        <a className="btn-secondary" href="/api/reports/export?type=inventory&format=xlsx"><Download size={15} className="mr-2"/>Export Excel</a>
        <button className="btn-secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={15} className={`mr-2 ${loading ? "animate-spin" : ""}`}/>Refresh</button>
      </>}
    />

    {error && <div className="mb-4 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700" role="alert">{error}</div>}

    <div className="grid gap-4 sm:grid-cols-3">
      {[
        { label: "Raw Material", value: totals.RAW_MATERIAL, count: activeLots.filter((lot) => lot.itemType === "RAW_MATERIAL").length, Icon: Warehouse },
        { label: "WIP / Intermediate", value: totals.WIP, count: activeLots.filter((lot) => lot.itemType === "WIP").length, Icon: Boxes },
        { label: "Finished Goods", value: totals.FINISHED_GOODS, count: activeLots.filter((lot) => lot.itemType === "FINISHED_GOODS").length, Icon: PackageCheck },
      ].map(({ label, value, count, Icon }) => <div className="card p-5" key={label}>
        <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500"><Icon size={17}/>{label}</div>
        <div className="mt-2 text-2xl font-black">{formatNumber(value / 1000)} T</div>
        <p className="text-xs text-slate-500">{count} active lots</p>
      </div>)}
    </div>

    <div className="mt-5">
      <div className="mb-3">
        <h2 className="text-lg font-black text-slate-900">Stock Aging Analysis</h2>
        <p className="text-xs text-slate-500">Inventory age is calculated from each lot&apos;s receipt date.</p>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        {itemTypes.map((type) => <AgingCard key={type.key} type={type} lots={activeLots}/>)}
      </div>
    </div>

    <section className="card mt-5 overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 p-5">
        <div>
          <h2 className="font-bold">Current Stock &amp; Location</h2>
          <p className="text-xs text-slate-500">Exact rack and slot are shown for warehouse retrieval.</p>
        </div>
      </div>
      <div className="table-wrap">
        <table className="erp-table">
          <thead><tr><th>Type</th><th>Code / Item</th><th>Rack / Slot</th><th>Batch / Lot</th><th>Age</th><th>Quantity</th><th>Updated</th></tr></thead>
          <tbody>
            {activeLots.map((lot) => <tr key={lot.id}>
              <td><StatusPill status={lot.itemType}/></td>
              <td><b>{lot.material?.code || lot.gradeCode || "—"}</b><div className="text-xs text-slate-500">{lot.itemName}</div></td>
              <td>{lot.rackSlot ? <>
                <div className="font-bold text-slate-900">{lot.rackSlot.rack.code} · {lot.rackSlot.code}</div>
                <div className="text-xs text-slate-500">Zone {lot.rackSlot.rack.zone} · Aisle {lot.rackSlot.rack.aisle} · Bay {lot.rackSlot.bayNo} · Level {lot.rackSlot.levelNo}</div>
              </> : <><div className="font-semibold text-amber-700">Unassigned</div><div className="text-xs text-slate-500">{lot.location || "No legacy location"}</div></>}</td>
              <td>{lot.batchLot}</td>
              <td><b>{ageDays(lot)} days</b><div className="text-xs text-slate-500">{lot.ageBucket || buckets.find((bucket) => ageDays(lot) >= bucket.min && ageDays(lot) <= bucket.max)?.label}</div></td>
              <td><b>{formatNumber(lot.quantityKg)} kg</b></td>
              <td>{new Date(lot.updatedAt).toLocaleString()}</td>
            </tr>)}
            {!activeLots.length && <tr><td colSpan={7} className="text-center text-slate-500" role="status">{loading ? "Loading inventory…" : "No active inventory lots found."}</td></tr>}
          </tbody>
        </table>
      </div>
    </section>

    <details className="card mt-5 overflow-hidden">
      <summary className="cursor-pointer list-none border-b border-slate-200 p-5">
        <span className="font-bold">Stock movement ledger</span>
        <span className="ml-2 text-xs font-normal text-slate-500">{movements.length} recorded movements</span>
      </summary>
      <section aria-label="Stock movement ledger">
      <div className="border-b border-slate-200 p-5">
        <p className="text-xs text-slate-500">Receipts, production issues, outputs, and physical adjustments.</p>
      </div>
      <div className="table-wrap">
        <table className="erp-table">
          <thead><tr><th>Time</th><th>Movement</th><th>Item / Batch</th><th>Quantity</th><th>Reason</th></tr></thead>
          <tbody>
            {movements.map((movement) => <tr key={movement.id}>
              <td>{new Date(movement.createdAt).toLocaleString()}</td>
              <td><StatusPill status={movement.movementType}/></td>
              <td><b>{movement.inventoryLot.itemName}</b><div className="text-xs text-slate-500">{movement.inventoryLot.batchLot}</div></td>
              <td>{formatNumber(movement.quantityKg)} kg</td>
              <td>{movement.reason || "—"}</td>
            </tr>)}
            {!movements.length && <tr><td colSpan={5} className="text-center text-slate-500">Movements will appear after production or adjustments.</td></tr>}
          </tbody>
        </table>
      </div>
      </section>
    </details>
  </>;
}
