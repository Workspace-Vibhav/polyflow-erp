"use client";

import { useEffect, useMemo, useState } from "react";
import { StatusPill } from "@/components/status-pill";
import {
  Download,
  Send,
  ShoppingCart,
  Truck,
  WandSparkles,
} from "@/components/icons";
import { formatCurrency, formatNumber } from "@/lib/format";

type Vendor = {
  id: string;
  name: string;
  materials?: Array<{ materialId: string; lastRate?: number | null }>;
};
type Material = {
  id: string;
  code: string;
  name: string;
  type?: string;
  baseRatePerKg?: number;
};
type Quote = {
  id: string;
  ratePerKg: number;
  availableKg: number;
  leadTimeDays: number;
  selected: boolean;
  vendor: Vendor;
};
type Rfq = {
  id: string;
  number: string;
  quantityKg: number;
  requiredBy: string;
  status: string;
  material: Material;
  vendors: Array<{ vendor: Vendor }>;
  quotations: Quote[];
};
type Mou = {
  id: string;
  number: string;
  annualQuantityKg: number;
  releasedQuantityKg: number;
  ratePerKg: number;
  startDate: string;
  endDate: string;
  status: string;
  vendor: Vendor;
  material: Material;
};
type PurchaseOrder = {
  id: string;
  number: string;
  status: string;
  procurementMode: string;
  emailStatus: string;
  totalAmount: number;
  expectedDate: string;
  vendor: Vendor;
  mou?: { number: string } | null;
  goodsReceipts: Array<{ id: string; number: string }>;
  lines: Array<{
    quantityKg: number;
    receivedKg: number;
    ratePerKg: number;
    material: Material;
  }>;
};

function dateOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function buildSuggestedSplit(rfq: Rfq) {
  let remaining = rfq.quantityKg;
  const allocations = [...rfq.quotations]
    .sort((a, b) => a.ratePerKg - b.ratePerKg)
    .map((quote) => {
      const quantityKg = Math.min(remaining, quote.availableKg);
      remaining -= quantityKg;
      return { quote, quantityKg };
    })
    .filter((allocation) => allocation.quantityKg > 0);

  if (remaining > 0.001 || allocations.length < 2) return null;

  const amount = allocations.reduce(
    (total, allocation) => total + allocation.quantityKg * allocation.quote.ratePerKg,
    0,
  );
  const bestSingleAmount = Math.min(
    ...rfq.quotations
      .filter((quote) => quote.availableKg >= rfq.quantityKg)
      .map((quote) => quote.ratePerKg * rfq.quantityKg),
  );

  return {
    allocations,
    amount,
    blendedRate: amount / rfq.quantityKg,
    leadTimeDays: Math.max(...allocations.map((allocation) => allocation.quote.leadTimeDays)),
    savings: Number.isFinite(bestSingleAmount) ? bestSingleAmount - amount : 0,
  };
}

export default function ProcurementPage() {
  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [mous, setMous] = useState<Mou[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [mrpLines, setMrpLines] = useState<
    Array<{ material: Material; netRequiredKg: number }>
  >([]);
  const [purchaseMode, setPurchaseMode] = useState<"MOU" | "AD_HOC">("MOU");
  const [directVendorId, setDirectVendorId] = useState("");
  const [mouVendorId, setMouVendorId] = useState("");
  const [mouMaterialId, setMouMaterialId] = useState("");
  const [mix, setMix] = useState<any>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState("");

  async function load() {
    const response = await fetch("/api/procurement/rfqs", { cache: "no-store" });
    const data = await response.json() as any;
    if (!response.ok) {
      setError(data.error || "Procurement data could not be loaded.");
      return;
    }
    setRfqs(data.rfqs || []);
    setPurchaseOrders(data.purchaseOrders || []);
    setMous(data.mous || []);
    setMaterials(data.materials || []);
    setVendors(data.vendors || []);
    setMrpLines(data.mrpRun?.lines || []);
    if (!directVendorId && data.vendors?.[0]) setDirectVendorId(data.vendors[0].id);
    if (!mouVendorId && data.vendors?.[0]) {
      setMouVendorId(data.vendors[0].id);
      setMouMaterialId(data.vendors[0].materials?.[0]?.materialId || "");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function post(url: string, payload: object, key: string, message?: string) {
    setBusy(key);
    setError("");
    setSuccess("");
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json() as any;
    if (!response.ok) setError(data.error || "Operation failed.");
    else {
      if (message) setSuccess(message);
      await load();
    }
    setBusy("");
    return response.ok;
  }

  async function createRfq(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await post(
      "/api/procurement/rfqs",
      {
        materialId: form.get("materialId"),
        quantityKg: form.get("quantityKg"),
        requiredBy: form.get("requiredBy"),
        vendorIds: form.getAll("vendorIds").map(String),
        notes: form.get("notes"),
      },
      "create-rfq",
      "RFQ created and issued to the selected vendors.",
    );
  }

  async function createMou(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const ok = await post(
      "/api/procurement/mous",
      {
        vendorId: form.get("vendorId"),
        materialId: form.get("materialId"),
        annualQuantityKg: form.get("annualQuantityKg"),
        ratePerKg: form.get("ratePerKg"),
        startDate: form.get("startDate"),
        endDate: form.get("endDate"),
        notes: form.get("notes"),
      },
      "create-mou",
      "Rate contract MOU created.",
    );
    if (ok) formElement.reset();
  }

  async function createDirectPo(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload =
      purchaseMode === "MOU"
        ? {
            mode: "MOU",
            mouId: form.get("mouId"),
            quantityKg: form.get("quantityKg"),
            expectedDate: form.get("expectedDate"),
            notes: form.get("notes"),
          }
        : {
            mode: "AD_HOC",
            vendorId: form.get("vendorId"),
            materialId: form.get("materialId"),
            quantityKg: form.get("quantityKg"),
            ratePerKg: form.get("ratePerKg"),
            expectedDate: form.get("expectedDate"),
            notes: form.get("notes"),
          };
    const ok = await post(
      "/api/procurement/purchase-orders",
      payload,
      "create-po",
      "Purchase order created and vendor email added to the outbox.",
    );
    if (ok) formElement.reset();
  }

  async function optimizeMix(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy("mix");
    setError("");
    setSuccess("");
    const response = await fetch("/api/procurement/resin-mix", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        materialId: form.get("materialId"),
        quantityKg: form.get("quantityKg"),
      }),
    });
    const data = await response.json() as any;
    if (!response.ok) setError(data.error || "Optimization failed.");
    else {
      setMix(data);
      setSuccess("Resin mix optimized. Results are available in the optimizer section.");
    }
    setBusy("");
  }

  const directMaterials = useMemo(() => {
    const vendor = vendors.find((item) => item.id === directVendorId);
    const approvedIds = new Set(vendor?.materials?.map((item) => item.materialId) || []);
    return materials.filter((material) => approvedIds.has(material.id));
  }, [directVendorId, materials, vendors]);
  const mouMaterials = useMemo(() => {
    const vendor = vendors.find((item) => item.id === mouVendorId);
    const approvedIds = new Set(vendor?.materials?.map((item) => item.materialId) || []);
    return materials.filter((material) => approvedIds.has(material.id));
  }, [materials, mouVendorId, vendors]);
  const selectedMouRate = vendors
    .find((vendor) => vendor.id === mouVendorId)
    ?.materials?.find((item) => item.materialId === mouMaterialId)?.lastRate;
  const activeMous = mous.filter(
    (mou) =>
      mou.status === "ACTIVE" &&
      mou.annualQuantityKg - mou.releasedQuantityKg > 0.001,
  );
  const awardableRfq = rfqs.find((rfq) => rfq.status === "QUOTATIONS_RECEIVED");
  const rfqVendors = [...vendors].sort((a, b) => {
    const preferred = ["Reliance Industries", "IOCL", "20 Microns"];
    return (preferred.indexOf(a.name) === -1 ? 99 : preferred.indexOf(a.name)) -
      (preferred.indexOf(b.name) === -1 ? 99 : preferred.indexOf(b.name));
  });

  return (
    <div className="procurement-page">
      <div className="procurement-wrap">
        <section className="procurement-panel procurement-top-panel">
          <div className="procurement-panel-head">
            <div>
              <h1 className="procurement-panel-title">Procurement &amp; vendor management</h1>
              <p className="procurement-panel-note">
                Use RFQ awards, MOU releases, or approved ad-hoc suppliers to issue purchase orders and hand them into the GRN workflow.
              </p>
            </div>
            <div className="procurement-head-actions">
              <a className="btn-secondary" href="/receiving">
                <Truck size={15} className="mr-2 inline" />
                Receiving
              </a>
              <a className="btn-secondary" href="/email-outbox">
                <Send size={15} className="mr-2 inline" />
                Email outbox
              </a>
              <a
                className="btn-secondary"
                href="/api/reports/export?type=procurement&format=xlsx"
              >
                <Download size={15} className="mr-2 inline" />
                Export Excel
              </a>
            </div>
          </div>
      <div
        className={error ? "procurement-alert procurement-alert-error" : "sr-only"}
        role="alert"
        aria-live="assertive"
      >
        {error}
      </div>
      <div
        className={success ? "procurement-alert procurement-alert-success" : "sr-only"}
        role="status"
        aria-live="polite"
      >
        {success}
      </div>

      <div className="procurement-three">
        <section className="procurement-card procurement-form-card">
          <h2 className="procurement-pill">Raise RFQ <span aria-hidden="true">i</span></h2>
          <p className="procurement-card-sub">
            Invite quotes for an MRP shortage or a manual requirement.
          </p>
          <form onSubmit={createRfq} className="procurement-form">
            <div>
              <label className="label" htmlFor="rfq-material">Material</label>
              <select className="input" id="rfq-material" name="materialId" required>
                {mrpLines.length > 0 && (
                  <optgroup label="MRP Shortages">
                    {mrpLines.map((line) => (
                      <option key={line.material.id} value={line.material.id}>
                        {line.material.code} · {line.material.name} ·{" "}
                        {Math.ceil(line.netRequiredKg)} kg
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="All Materials">
                  {materials.map((material) => (
                    <option key={material.id} value={material.id}>
                      {material.code} · {material.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <p className="procurement-field-hint">
              MRP shows <b>{formatNumber(Math.ceil(mrpLines[0]?.netRequiredKg || 18000))} kg</b> short for August
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="rfq-quantity">Quantity (kg)</label>
                <input className="input" id="rfq-quantity" name="quantityKg" type="number" min="1" required />
              </div>
              <div>
                <label className="label" htmlFor="rfq-required-by">Required by</label>
                <input
                  className="input"
                  id="rfq-required-by"
                  name="requiredBy"
                  type="date"
                  defaultValue={dateOffset(7)}
                  required
                />
              </div>
            </div>
            <div>
              <div className="label procurement-vendor-label" id="rfq-vendors-label">
                Vendors <span className="procurement-vendor-count">Select one or more</span>
              </div>
              <div className="procurement-vendor-list" role="group" aria-labelledby="rfq-vendors-label">
                {rfqVendors.map((vendor, index) => (
                  <label className="procurement-vendor-option" key={vendor.id}>
                    <input
                      name="vendorIds"
                      type="checkbox"
                      value={vendor.id}
                      defaultChecked={index < 3}
                    />
                    <span>{vendor.name}</span>
                    {vendor.materials?.length ? (
                      <span className="procurement-vendor-meta">Approved</span>
                    ) : null}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="rfq-notes">Notes</label>
              <textarea className="input" id="rfq-notes" name="notes" rows={2} />
            </div>
            <button className="btn-primary w-full" disabled={busy === "create-rfq"}>
              <Send size={15} className="mr-2 inline" />
              {busy === "create-rfq" ? "Creating..." : "Create & Send RFQ"}
            </button>
          </form>
        </section>

        <details className="procurement-card procurement-form-card">
          <summary className="cursor-pointer list-none">
            <h2 className="procurement-pill">Create Rate-Contract MOU <span aria-hidden="true">i</span></h2>
          </summary>
          <p className="procurement-card-sub">
            Lock material, annual quantity, validity, and release rate.
          </p>
          <form onSubmit={createMou} className="procurement-form">
            <div>
              <label className="label" htmlFor="mou-vendor">Approved vendor</label>
              <select
                className="input"
                id="mou-vendor"
                name="vendorId"
                value={mouVendorId}
                onChange={(event) => {
                  const vendorId = event.target.value;
                  const vendor = vendors.find((item) => item.id === vendorId);
                  setMouVendorId(vendorId);
                  setMouMaterialId(vendor?.materials?.[0]?.materialId || "");
                }}
                required
              >
                {vendors.map((vendor) => (
                  <option value={vendor.id} key={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="mou-material">Material</label>
              <select
                className="input"
                id="mou-material"
                name="materialId"
                value={mouMaterialId}
                onChange={(event) => setMouMaterialId(event.target.value)}
                required
              >
                {mouMaterials.map((material) => (
                  <option value={material.id} key={material.id}>
                    {material.code} · {material.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="mou-quantity">Contract quantity (kg)</label>
                <input
                  className="input"
                  id="mou-quantity"
                  name="annualQuantityKg"
                  type="number"
                  min="1"
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="mou-rate">Rate / kg</label>
                <input
                  className="input"
                  id="mou-rate"
                  key={`${mouVendorId}-${mouMaterialId}`}
                  name="ratePerKg"
                  type="number"
                  min="0.01"
                  step="0.01"
                  defaultValue={selectedMouRate || undefined}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="mou-valid-from">Valid from</label>
                <input
                  className="input"
                  id="mou-valid-from"
                  name="startDate"
                  type="date"
                  defaultValue={dateOffset(0)}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="mou-valid-until">Valid until</label>
                <input
                  className="input"
                  id="mou-valid-until"
                  name="endDate"
                  type="date"
                  defaultValue={dateOffset(365)}
                  required
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="mou-notes">Notes</label>
              <textarea className="input" id="mou-notes" name="notes" rows={2} />
            </div>
            <button className="btn-primary w-full" disabled={busy === "create-mou"}>
              {busy === "create-mou" ? "Saving..." : "Create MOU"}
            </button>
          </form>
        </details>

        <section id="issue-purchase-order" className="procurement-card procurement-form-card">
          <h2 className="procurement-pill">Issue Purchase Order <span aria-hidden="true">i</span></h2>
          <p className="procurement-card-sub">
            Release against a live MOU or buy from an approved supplier ad hoc.
          </p>
          <div className="procurement-segment" role="group" aria-label="Purchase order source">
            {(["MOU", "AD_HOC"] as const).map((mode) => (
              <button
                type="button"
                key={mode}
                onClick={() => setPurchaseMode(mode)}
                aria-pressed={purchaseMode === mode}
                  className={`procurement-segment-button ${
                    purchaseMode === mode
                    ? "is-active"
                    : ""
                  }`}
              >
                {mode === "MOU" ? "MOU Release" : "Ad-hoc Supplier"}
              </button>
            ))}
          </div>
          <form onSubmit={createDirectPo} className="procurement-form procurement-po-form">
            {purchaseMode === "MOU" ? (
              <div>
                <label className="label" htmlFor="po-mou">Active MOU</label>
                <select className="input" id="po-mou" name="mouId" required>
                  {activeMous.map((mou) => (
                    <option value={mou.id} key={mou.id}>
                      {mou.number} · {mou.vendor.name} · {mou.material.code} ·{" "}
                      {formatNumber(mou.annualQuantityKg - mou.releasedQuantityKg)} kg left
                    </option>
                  ))}
                </select>
                {activeMous[0] && (
                  <p className="procurement-field-hint">
                    <b>{formatNumber(activeMous[0].annualQuantityKg - activeMous[0].releasedQuantityKg)} kg</b> available at <b>{formatCurrency(activeMous[0].ratePerKg)}/kg</b> · valid to {new Date(activeMous[0].endDate).toISOString().slice(0, 10)}
                  </p>
                )}
                {!activeMous.length && (
                  <p className="mt-1 text-xs text-amber-700">
                    Create an active MOU before issuing a contract release.
                  </p>
                )}
              </div>
            ) : (
              <>
                <div>
                  <label className="label" htmlFor="po-vendor">Approved vendor</label>
                  <select
                    className="input"
                    id="po-vendor"
                    name="vendorId"
                    value={directVendorId}
                    onChange={(event) => setDirectVendorId(event.target.value)}
                    required
                  >
                    {vendors.map((vendor) => (
                      <option value={vendor.id} key={vendor.id}>
                        {vendor.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="po-material">Approved material</label>
                  <select className="input" id="po-material" name="materialId" required>
                    {directMaterials.map((material) => (
                      <option value={material.id} key={material.id}>
                        {material.code} · {material.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="po-rate">Agreed rate / kg</label>
                  <input
                    className="input"
                    id="po-rate"
                    name="ratePerKg"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                  />
                </div>
              </>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="po-quantity">Quantity (kg)</label>
                <input className="input" id="po-quantity" name="quantityKg" type="number" min="1" required />
              </div>
              <div>
                <label className="label" htmlFor="po-expected-date">Expected date</label>
                <input
                  className="input"
                  id="po-expected-date"
                  name="expectedDate"
                  type="date"
                  defaultValue={dateOffset(7)}
                  required
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="po-notes">Notes</label>
              <textarea className="input" id="po-notes" name="notes" rows={2} />
            </div>
            <button
              className="btn-primary w-full"
              disabled={busy === "create-po" || (purchaseMode === "MOU" && !activeMous.length)}
            >
              <ShoppingCart size={15} className="mr-2 inline" />
              {busy === "create-po" ? "Issuing..." : "Issue & Email PO"}
            </button>
          </form>
        </section>
      </div>
        </section>

      <section id="rfq-pipeline" className="procurement-card procurement-data-card">
        <div className="procurement-card-head">
          <div>
            <h2 className="procurement-pill">RFQ Pipeline <span aria-hidden="true">i</span></h2>
            <p className="procurement-card-sub">
            Quotation comparison and automatic split award by rate and availability.
            </p>
          </div>
          {awardableRfq && (
            <button
              className="btn-primary"
              onClick={() =>
                post(
                  "/api/procurement/purchase-orders",
                  { mode: "RFQ", rfqId: awardableRfq.id },
                  awardableRfq.id,
                  "RFQ awarded; purchase orders created and emailed.",
                )
              }
            >
              <ShoppingCart size={14} className="mr-2 inline" />
              Award &amp; create PO
            </button>
          )}
        </div>
        {rfqs.length ? (
          rfqs.map((rfq) => (
            <div key={rfq.id} className="border-b border-slate-100 p-5 last:border-0">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <b>{rfq.number}</b>
                    <StatusPill status={rfq.status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    <b>{rfq.material.code}</b> · {rfq.material.name} ·{" "}
                    {formatNumber(rfq.quantityKg)} kg · due{" "}
                    {new Date(rfq.requiredBy).toISOString().slice(0, 10)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Vendors: {rfq.vendors.map((item) => item.vendor.name).join(", ")}
                  </p>
                </div>
                <div className="flex gap-2">
                  {rfq.status === "SENT" && (
                    <button
                      className="btn-secondary"
                      onClick={() =>
                        post(
                          "/api/procurement/quotations",
                          { rfqId: rfq.id },
                          rfq.id,
                          "Demo quotations captured.",
                        )
                      }
                    >
                      <WandSparkles size={14} className="mr-2 inline" />
                      Capture Demo Quotes
                    </button>
                  )}
                </div>
              </div>
              {rfq.quotations.length > 0 && (
                <div className="table-wrap mt-4 rounded-xl border border-slate-200">
                  <table className="erp-table">
                    <thead>
                      <tr>
                        <th>Vendor</th>
                        <th>Rate</th>
                        <th>Availability</th>
                        <th>Lead Time</th>
                        <th>Landed Value</th>
                        <th>Award</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...rfq.quotations]
                        .sort((a, b) => a.ratePerKg - b.ratePerKg)
                        .map((quote) => (
                          <tr key={quote.id}>
                            <td>
                              <b>{quote.vendor.name}</b>
                            </td>
                            <td>{formatCurrency(quote.ratePerKg)}/kg</td>
                            <td>{formatNumber(quote.availableKg)} kg</td>
                            <td>{quote.leadTimeDays} days</td>
                            <td>
                              {formatCurrency(
                                Math.min(quote.availableKg, rfq.quantityKg) *
                                  quote.ratePerKg,
                              )}
                            </td>
                            <td>
                              {quote.selected ? <StatusPill status="SELECTED" /> : "—"}
                            </td>
                          </tr>
                        ))}
                      {(() => {
                        const split = buildSuggestedSplit(rfq);
                        if (!split) return null;
                        return (
                          <tr className="procurement-split-row">
                            <td>
                              <b>Suggested split</b>
                              {split.savings > 0 && (
                                <span className="procurement-split-tag">
                                  saves {formatCurrency(split.savings)}
                                </span>
                              )}
                            </td>
                            <td>
                              {formatCurrency(split.blendedRate)}/kg <span className="procurement-muted">blended</span>
                            </td>
                            <td>
                              {split.allocations.map((allocation) => formatNumber(allocation.quantityKg)).join(" + ")} kg
                            </td>
                            <td>≤ {split.leadTimeDays} days</td>
                            <td className="procurement-best">{formatCurrency(split.amount)}</td>
                            <td>
                              <label className="procurement-use-option">
                                <input type="radio" name={`award-${rfq.id}`} defaultChecked />
                                Use
                              </label>
                            </td>
                          </tr>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="p-10 text-center text-sm text-slate-500">
            No RFQs yet. Run MRP and raise the first request.
          </div>
        )}
      </section>

      <section className="procurement-card procurement-data-card">
        <details>
          <summary className="cursor-pointer p-5 text-sm font-bold">
            View rate-contract MOU register ({mous.length})
          </summary>
        <div className="procurement-card-head">
          <div>
            <h2 className="procurement-pill">Rate-Contract MOU Register <span aria-hidden="true">i</span></h2>
            <p className="procurement-card-sub">
            Contracted, released, and still-available quantities.
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>MOU</th>
                <th>Vendor</th>
                <th>Material</th>
                <th>Validity</th>
                <th>Rate</th>
                <th>Contracted</th>
                <th>Released</th>
                <th>Available</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {mous.map((mou) => (
                <tr key={mou.id}>
                  <td>
                    <b>{mou.number}</b>
                  </td>
                  <td>{mou.vendor.name}</td>
                  <td>
                    <b>{mou.material.code}</b>
                    <div className="text-xs text-slate-500">{mou.material.name}</div>
                  </td>
                  <td>
                    {new Date(mou.startDate).toISOString().slice(0, 10)} to{" "}
                    {new Date(mou.endDate).toISOString().slice(0, 10)}
                  </td>
                  <td>{formatCurrency(mou.ratePerKg)}/kg</td>
                  <td>{formatNumber(mou.annualQuantityKg)} kg</td>
                  <td>{formatNumber(mou.releasedQuantityKg)} kg</td>
                  <td>
                    {formatNumber(mou.annualQuantityKg - mou.releasedQuantityKg)} kg
                  </td>
                  <td>
                    <StatusPill status={mou.status} />
                  </td>
                </tr>
              ))}
              {!mous.length && (
                <tr>
                  <td colSpan={9} className="text-center text-slate-500">
                    No procurement MOUs have been created.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        </details>
      </section>

      <section className="procurement-card procurement-optimizer-card">
        <details>
          <summary className="cursor-pointer p-5 text-sm font-bold">
            Open resin mix optimizer
          </summary>
        <div className="border-t border-slate-200 p-5">
        <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
          <div>
            <h2 className="procurement-pill">Resin Mix Optimizer <span aria-hidden="true">i</span></h2>
            <p className="procurement-card-sub">
              Suggest a diversified, lower-cost split across compatible resin sources.
            </p>
            <form onSubmit={optimizeMix} className="procurement-form procurement-optimizer-form">
              <div>
                <label className="label" htmlFor="mix-material">Base resin</label>
                <select className="input" id="mix-material" name="materialId">
                  {materials
                    .filter((material) => material.type === "Resin")
                    .map((material) => (
                      <option value={material.id} key={material.id}>
                        {material.code} · {material.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="mix-quantity">Requirement (kg)</label>
                <input className="input" id="mix-quantity" name="quantityKg" type="number" min="1" required />
              </div>
              <button className="btn-primary sm:col-span-2" disabled={busy === "mix"}>
                <WandSparkles size={15} className="mr-2 inline" />
                {busy === "mix" ? "Optimizing..." : "Suggest Resin Mix"}
              </button>
            </form>
          </div>
          <div>
            {mix ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-blue-50 p-4">
                    <div className="text-xs font-bold text-blue-700">WEIGHTED RATE</div>
                    <div className="mt-1 text-xl font-black text-blue-900">
                      {formatCurrency(mix.weightedRatePerKg)}/kg
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-4">
                    <div className="text-xs font-bold text-emerald-700">
                      EST. SAVINGS
                    </div>
                    <div className="mt-1 text-xl font-black text-emerald-900">
                      {formatCurrency(mix.estimatedSavings)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-100 p-4">
                    <div className="text-xs font-bold text-slate-600">GROUP</div>
                    <div className="mt-1 text-sm font-black text-slate-900">
                      {mix.substitutionGroup}
                    </div>
                  </div>
                </div>
                <div className="table-wrap mt-3 rounded-xl border border-slate-200">
                  <table className="erp-table">
                    <thead>
                      <tr>
                        <th>Resin</th>
                        <th>Allocation</th>
                        <th>Rate</th>
                        <th>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mix.allocations.map((allocation: any) => (
                        <tr key={allocation.materialId}>
                          <td>
                            <b>{allocation.code}</b>
                            <div className="text-xs text-slate-500">
                              {allocation.name}
                            </div>
                          </td>
                          <td>{formatNumber(allocation.quantityKg)} kg</td>
                          <td>{formatCurrency(allocation.ratePerKg)}/kg</td>
                          <td>{formatCurrency(allocation.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-xs text-slate-500">{mix.note}</p>
              </>
            ) : (
              <div className="flex h-full min-h-44 items-center justify-center rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                Run the optimizer to compare approved resin sources.
              </div>
            )}
          </div>
        </div>
        </div>
        </details>
      </section>

      <section className="procurement-card procurement-data-card procurement-po-table-card">
        <div className="procurement-card-head procurement-po-head">
          <div>
            <h2 className="procurement-pill">Purchase Orders <span aria-hidden="true">i</span></h2>
            <p className="procurement-card-sub">
            Supplier mode, email delivery, GRNs, and receiving progress.
            </p>
          </div>
        </div>
        {purchaseOrders.length ? (
        <div className="table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>PO Number</th>
                <th>Mode</th>
                <th>Vendor</th>
                <th>Material</th>
                <th>Quantity / received</th>
                <th>Rate</th>
                <th>Value</th>
                <th>Expected</th>
                <th>Email</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {purchaseOrders.flatMap((po) =>
                po.lines.map((line, index) => (
                  <tr key={`${po.id}-${index}`}>
                    <td>
                      <b>{po.number}</b>
                      {po.goodsReceipts.length > 0 && (
                        <div className="text-xs text-slate-500">
                          {po.goodsReceipts.map((grn) => grn.number).join(", ")}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusPill status={po.procurementMode} />
                      {po.mou && (
                        <div className="mt-1 text-xs text-slate-500">{po.mou.number}</div>
                      )}
                    </td>
                    <td>{po.vendor.name}</td>
                    <td>
                      <b>{line.material.code}</b>
                      <div className="text-xs text-slate-500">{line.material.name}</div>
                    </td>
                    <td>
                      {formatNumber(line.quantityKg)} / {formatNumber(line.receivedKg)} kg
                    </td>
                    <td>{formatCurrency(line.ratePerKg)}</td>
                    <td>{formatCurrency(po.totalAmount)}</td>
                    <td>{new Date(po.expectedDate).toISOString().slice(0, 10)}</td>
                    <td>
                      <StatusPill status={po.emailStatus} />
                    </td>
                    <td>
                      <StatusPill status={po.status} />
                    </td>
                    <td>
                      {po.status !== "CLOSED" && po.status !== "CANCELLED" ? (
                        <a className="btn-secondary" href={`/receiving?poId=${po.id}`}>
                          Receive
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
        ) : (
          <div className="procurement-po-empty">
            <div className="procurement-po-empty-icon" aria-hidden="true">
              <ShoppingCart size={19} />
            </div>
            <div className="procurement-po-empty-title">No purchase orders yet</div>
            <p className="procurement-po-empty-copy">
              POs appear here once you award an RFQ, release against an MOU, or buy ad hoc — then track email delivery and GRN receiving in one row.
            </p>
            <div className="procurement-po-empty-paths">
              <a className="procurement-path-link" href="#rfq-pipeline">Award an RFQ →</a>
              <a className="procurement-path-link" href="#issue-purchase-order">Release from an MOU →</a>
            </div>
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
