"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Boxes, ChevronRight, RefreshCw, Warehouse } from "@/components/icons";
import { formatNumber } from "@/lib/format";

type Lot = {
  id: string;
  itemType: string;
  itemName: string;
  batchLot: string;
  quantityKg: number;
  gradeCode?: string | null;
  material?: { code: string; name: string } | null;
};

type Slot = {
  id: string;
  code: string;
  bayNo: number;
  levelNo: number;
  maxCapacityKg: number;
  occupiedKg: number;
  availableKg: number;
  utilizationPct: number;
  lots: Lot[];
};

type Rack = {
  id: string;
  code: string;
  name: string;
  zone: string;
  aisle: string;
  description?: string | null;
  slots: Slot[];
};

function utilizationStyle(value: number) {
  if (value >= 90) return { bar: "bg-red-500", text: "text-red-700", border: "border-red-200" };
  if (value >= 65) return { bar: "bg-amber-500", text: "text-amber-700", border: "border-amber-200" };
  if (value > 0) return { bar: "bg-emerald-500", text: "text-emerald-700", border: "border-emerald-200" };
  return { bar: "bg-slate-300", text: "text-slate-500", border: "border-slate-200" };
}

export default function InventoryVisualizationPage() {
  const [racks, setRacks] = useState<Rack[]>([]);
  const [unassignedLots, setUnassignedLots] = useState<Lot[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [zone, setZone] = useState("ALL");
  const [selectedLotId, setSelectedLotId] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/inventory/racks", { cache: "no-store" });
      const data = await response.json() as any;
      if (!response.ok) throw new Error(data.error || "Warehouse layout could not be loaded");
      setRacks(data.racks || []);
      setUnassignedLots(data.unassignedLots || []);
      setCanManage(Boolean(data.canManage));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Warehouse layout could not be loaded");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  const allLots = useMemo(() => {
    const byId = new Map<string, Lot>();
    for (const lot of unassignedLots) byId.set(lot.id, lot);
    for (const rack of racks) for (const slot of rack.slots) for (const lot of slot.lots) byId.set(lot.id, lot);
    return [...byId.values()].sort((a, b) => a.itemName.localeCompare(b.itemName));
  }, [racks, unassignedLots]);

  const slots = useMemo(() => racks.flatMap((rack) => rack.slots.map((slot) => ({ ...slot, rack }))), [racks]);
  const zones = useMemo(() => [...new Set(racks.map((rack) => rack.zone))].sort(), [racks]);
  const filteredRacks = zone === "ALL" ? racks : racks.filter((rack) => rack.zone === zone);
  const totalCapacity = slots.reduce((sum, slot) => sum + slot.maxCapacityKg, 0);
  const totalOccupied = slots.reduce((sum, slot) => sum + slot.occupiedKg, 0);

  function beginMove(lotId: string, slotId?: string) {
    setSelectedLotId(lotId);
    if (slotId) setSelectedSlotId(slotId);
    document.getElementById("rack-assignment")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function assign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/inventory/racks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ inventoryLotId: selectedLotId, rackSlotId: selectedSlotId }),
      });
      const data = await response.json() as any;
      if (!response.ok) throw new Error(data.error || "Inventory could not be moved");
      setMessage("Inventory location updated successfully.");
      setSelectedLotId("");
      setSelectedSlotId("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inventory could not be moved");
    } finally {
      setSaving(false);
    }
  }

  return <>
    <PageHeader
      title="Warehouse Rack Visualization"
      description="Rack-wise inventory map with exact zone, aisle, bay, and level for every lot."
      actions={<>
        <Link href="/inventory" className="btn-secondary">Inventory Register</Link>
        <button className="btn-secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={15} className={`mr-2 ${loading ? "animate-spin" : ""}`}/>Refresh</button>
      </>}
    />

    {error && <div className="mb-4 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700" role="alert">{error}</div>}
    {message && <div className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700" role="status">{message}</div>}

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="card p-5"><div className="text-xs font-black uppercase tracking-wide text-slate-500">Warehouse Racks</div><div className="mt-2 text-2xl font-black">{racks.length}</div><div className="text-xs text-slate-500">{zones.length} zones · {slots.length} slots</div></div>
      <div className="card p-5"><div className="text-xs font-black uppercase tracking-wide text-slate-500">Stored Inventory</div><div className="mt-2 text-2xl font-black">{formatNumber(totalOccupied / 1000)} T</div><div className="text-xs text-slate-500">of {formatNumber(totalCapacity / 1000)} T capacity</div></div>
      <div className="card p-5"><div className="text-xs font-black uppercase tracking-wide text-slate-500">Warehouse Use</div><div className="mt-2 text-2xl font-black">{formatNumber(totalCapacity ? totalOccupied / totalCapacity * 100 : 0)}%</div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.min(100, totalCapacity ? totalOccupied / totalCapacity * 100 : 0)}%` }}/></div></div>
      <div className="card p-5"><div className="text-xs font-black uppercase tracking-wide text-slate-500">Unassigned Lots</div><div className={`mt-2 text-2xl font-black ${unassignedLots.length ? "text-amber-600" : "text-emerald-600"}`}>{unassignedLots.length}</div><div className="text-xs text-slate-500">{formatNumber(unassignedLots.reduce((sum, lot) => sum + lot.quantityKg, 0))} kg awaiting location</div></div>
    </div>

    {canManage && <section id="rack-assignment" className="card mt-5 p-5">
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600"><Warehouse size={20}/></span>
        <div><h2 className="font-black">Assign or Move Inventory</h2><p className="text-xs text-slate-500">Choose a lot and its destination slot. Slot capacity is validated before movement.</p></div>
      </div>
      <form onSubmit={assign} className="mt-4 grid gap-3 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
        <div>
          <label className="label" htmlFor="inventory-lot">Inventory lot</label>
          <select id="inventory-lot" className="input" value={selectedLotId} onChange={(event) => setSelectedLotId(event.target.value)} required>
            <option value="">Select inventory lot</option>
            {allLots.map((lot) => <option key={lot.id} value={lot.id}>{lot.material?.code || lot.gradeCode || lot.itemName} · {lot.batchLot} · {formatNumber(lot.quantityKg)} kg</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="destination-rack-slot">Destination rack slot</label>
          <select id="destination-rack-slot" className="input" value={selectedSlotId} onChange={(event) => setSelectedSlotId(event.target.value)} required>
            <option value="">Select destination slot</option>
            {slots.map((slot) => <option key={slot.id} value={slot.id}>{slot.rack.code} / {slot.code} · Zone {slot.rack.zone}, Aisle {slot.rack.aisle} · {formatNumber(slot.availableKg)} kg free</option>)}
          </select>
        </div>
        <button className="btn-primary" disabled={saving}>{saving ? "Moving…" : "Confirm Location"}</button>
      </form>
    </section>}

    {!canManage && !loading && <div className="card mt-5 border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">Rack assignments are read-only for your role. Store, management, or administrator access is required to move inventory.</div>}

    <section className="mt-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-lg font-black">Rack-wise Layout</h2><p className="text-xs text-slate-500">Higher levels appear first; bays run left to right.</p></div>
        <div>
          <label className="label" htmlFor="warehouse-zone">Filter by zone</label>
          <select id="warehouse-zone" className="input min-w-44" value={zone} onChange={(event) => setZone(event.target.value)}>
            <option value="ALL">All warehouse zones</option>
            {zones.map((value) => <option value={value} key={value}>Zone {value}</option>)}
          </select>
        </div>
      </div>

      <div className="space-y-5">
        {filteredRacks.map((rack) => {
          const levels = [...new Set(rack.slots.map((slot) => slot.levelNo))].sort((a, b) => b - a);
          const rackOccupied = rack.slots.reduce((sum, slot) => sum + slot.occupiedKg, 0);
          const rackCapacity = rack.slots.reduce((sum, slot) => sum + slot.maxCapacityKg, 0);
          return <article className="card overflow-hidden" key={rack.id}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 p-5">
              <div className="flex items-start gap-3">
                <span className="rounded-xl bg-slate-900 p-2.5 text-white"><Boxes size={19}/></span>
                <div>
                  <div className="flex items-center gap-2"><h3 className="text-lg font-black">{rack.code}</h3><span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-black uppercase text-blue-700">Zone {rack.zone}</span></div>
                  <div className="text-sm font-semibold text-slate-600">{rack.name}</div>
                  <div className="mt-0.5 text-xs text-slate-500">Aisle {rack.aisle}{rack.description ? ` · ${rack.description}` : ""}</div>
                </div>
              </div>
              <div className="min-w-44 text-right">
                <div className="font-black">{formatNumber(rackOccupied)} / {formatNumber(rackCapacity)} kg</div>
                <div className="text-xs text-slate-500">{formatNumber(rackCapacity ? rackOccupied / rackCapacity * 100 : 0)}% occupied · {rack.slots.filter((slot) => slot.occupiedKg === 0).length} empty slots</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label={`${rack.code} utilization`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rackCapacity ? rackOccupied / rackCapacity * 100 : 0)}>
                  <div className="h-full rounded-full bg-blue-600" style={{ width: `${Math.min(100, rackCapacity ? rackOccupied / rackCapacity * 100 : 0)}%` }}/>
                </div>
              </div>
            </div>
            <div className="space-y-3 overflow-x-auto p-5">
              {levels.map((level) => <div className="flex min-w-max items-stretch gap-3" key={level}>
                <div className="flex w-16 shrink-0 items-center justify-center rounded-xl bg-slate-900 px-2 text-center text-xs font-black text-white">Level<br/>{level}</div>
                {rack.slots.filter((slot) => slot.levelNo === level).sort((a, b) => a.bayNo - b.bayNo).map((slot) => {
                  const style = utilizationStyle(slot.utilizationPct);
                  return <div className={`w-64 shrink-0 rounded-xl border bg-white p-3 ${style.border}`} key={slot.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div><div className="font-black text-slate-900">{slot.code}</div><div className="text-[11px] text-slate-500">{formatNumber(slot.availableKg)} kg free</div></div>
                      <div className={`text-xs font-black ${style.text}`}>{formatNumber(slot.utilizationPct)}%</div>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${style.bar}`} style={{ width: `${Math.min(100, slot.utilizationPct)}%` }}/></div>
                    <div className="mt-1 text-[10px] text-slate-500">{formatNumber(slot.occupiedKg)} / {formatNumber(slot.maxCapacityKg)} kg</div>
                    <div className="mt-3 space-y-2">
                      {slot.lots.map((lot) => <button type="button" onClick={() => canManage && beginMove(lot.id)} className={`block w-full rounded-lg bg-slate-50 p-2 text-left ${canManage ? "hover:bg-blue-50" : "cursor-default"}`} key={lot.id}>
                        <div className="flex items-center justify-between gap-2"><span className="truncate text-xs font-black text-slate-800">{lot.material?.code || lot.gradeCode || lot.itemName}</span>{canManage && <ChevronRight size={12} className="shrink-0 text-blue-600"/>}</div>
                        <div className="truncate text-[10px] text-slate-500">{lot.batchLot} · {formatNumber(lot.quantityKg)} kg</div>
                      </button>)}
                      {!slot.lots.length && <div className="rounded-lg border border-dashed border-slate-200 py-4 text-center text-[11px] font-semibold text-slate-400">Available</div>}
                    </div>
                  </div>;
                })}
              </div>)}
            </div>
          </article>;
        })}
        {!filteredRacks.length && <div className="card p-10 text-center text-sm text-slate-500" role="status">{loading ? "Loading warehouse layout…" : "No warehouse racks found for this zone."}</div>}
      </div>
    </section>

    {unassignedLots.length > 0 && <section className="card mt-5 overflow-hidden">
      <div className="border-b border-amber-100 bg-amber-50 p-5"><h2 className="font-black text-amber-900">Lots Awaiting Rack Assignment</h2><p className="text-xs text-amber-700">These lots have stock but no exact warehouse slot.</p></div>
      <div className="divide-y divide-slate-100">
        {unassignedLots.map((lot) => <div className="flex flex-wrap items-center justify-between gap-3 p-4" key={lot.id}>
          <div><div className="font-bold">{lot.material?.code || lot.gradeCode || lot.itemName}</div><div className="text-xs text-slate-500">{lot.itemName} · Batch {lot.batchLot}</div></div>
          <div className="flex items-center gap-3"><b>{formatNumber(lot.quantityKg)} kg</b>{canManage && <button type="button" className="btn-secondary py-2" onClick={() => beginMove(lot.id)}>Assign slot</button>}</div>
        </div>)}
      </div>
    </section>}
  </>;
}
