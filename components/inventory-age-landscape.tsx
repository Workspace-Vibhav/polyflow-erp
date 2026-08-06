"use client";

import { Fragment, useEffect, useMemo, useState } from "react";

type InventoryLot = {
  id: string;
  itemType: string;
  itemName: string;
  batchLot: string;
  quantityKg: number;
  location?: string;
  receivedAt?: string;
  updatedAt: string;
  ageDays?: number;
  material?: { code: string; name: string } | null;
  rackSlot?: {
    code: string;
    bayNo: number;
    levelNo: number;
    rack: { code: string; zone: string; aisle: string };
  } | null;
};

const AGE_BUCKETS = ["0–30", "31–60", "61–90", "91–120", "121–180", ">180"];
const AGE_COLORS = [
  { rgb: "46,158,139", wash: "#EAF4F1", text: "#1F7A6A" },
  { rgb: "233,160,47", wash: "#FBF0DC", text: "#B27716" },
  { rgb: "223,168,60", wash: "#FBF0DC", text: "#A8721B" },
  { rgb: "224,123,57", wash: "#FBEFE4", text: "#B95F24" },
  { rgb: "224,102,47", wash: "#FBEFE4", text: "#A8511C" },
  { rgb: "238,100,97", wash: "#FBEAE9", text: "#C33D3A" },
];
const ITEM_TYPES = [
  { id: "RAW_MATERIAL", name: "Raw material", short: "Raw", dot: "#2E9E8B" },
  { id: "WIP", name: "WIP / intermediate", short: "WIP", dot: "#E9A02F" },
  { id: "FINISHED_GOODS", name: "Finished goods", short: "Finished", dot: "#4A6FA5" },
];

function lotAge(lot: InventoryLot) {
  if (typeof lot.ageDays === "number") return lot.ageDays;
  const received = new Date(lot.receivedAt || lot.updatedAt).getTime();
  return Math.max(0, Math.floor((Date.now() - received) / 86_400_000));
}

function ageBucket(age: number) {
  if (age <= 30) return 0;
  if (age <= 60) return 1;
  if (age <= 90) return 2;
  if (age <= 120) return 3;
  if (age <= 180) return 4;
  return 5;
}

function tonnes(valueKg: number) {
  return (valueKg / 1000).toFixed(1).replace(/\.0$/, "");
}

function formatKg(valueKg: number) {
  return valueKg.toLocaleString("en-IN");
}

function rackLabel(lot: InventoryLot) {
  if (lot.rackSlot) return `${lot.rackSlot.rack.code} · ${lot.rackSlot.code}`;
  return lot.location || "Unassigned";
}

export function InventoryAgeLandscape() {
  const [lots, setLots] = useState<InventoryLot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selection, setSelection] = useState<{ type: string | null; bucket: number | null }>({
    type: null,
    bucket: 5,
  });

  useEffect(() => {
    let mounted = true;
    fetch("/api/inventory", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: any) => {
        if (mounted) setLots(data.lots || []);
      })
      .catch(() => {
        if (mounted) setLots([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const activeLots = useMemo(() => lots.filter((lot) => lot.quantityKg > 0), [lots]);
  const totalKg = useMemo(
    () => activeLots.reduce((sum, lot) => sum + lot.quantityKg, 0),
    [activeLots],
  );
  const matrix = useMemo(
    () =>
      ITEM_TYPES.map((type) => {
        const cells = AGE_BUCKETS.map((_, bucket) =>
          activeLots
            .filter((lot) => lot.itemType === type.id && ageBucket(lotAge(lot)) === bucket)
            .reduce((sum, lot) => sum + lot.quantityKg, 0),
        );
        return { type, cells, total: cells.reduce((sum, value) => sum + value, 0) };
      }),
    [activeLots],
  );
  const bucketTotals = AGE_BUCKETS.map((_, bucket) =>
    matrix.reduce((sum, row) => sum + row.cells[bucket], 0),
  );
  const maxCell = Math.max(1, ...matrix.flatMap((row) => row.cells));

  const filteredLots = useMemo(
    () =>
      activeLots
        .filter((lot) => {
          const bucket = ageBucket(lotAge(lot));
          return (
            (selection.type === null || lot.itemType === selection.type) &&
            (selection.bucket === null || bucket === selection.bucket)
          );
        })
        .sort((a, b) => lotAge(b) - lotAge(a)),
    [activeLots, selection],
  );
  const filteredKg = filteredLots.reduce((sum, lot) => sum + lot.quantityKg, 0);

  const filterLabel =
    selection.type === null && selection.bucket === null
      ? "All stock"
      : selection.type === null
        ? selection.bucket === 5
          ? "Older than 180 days"
          : `${AGE_BUCKETS[selection.bucket as number]} days`
        : selection.bucket === null
          ? ITEM_TYPES.find((type) => type.id === selection.type)?.name || "Stock"
          : `${ITEM_TYPES.find((type) => type.id === selection.type)?.name || "Stock"} · ${selection.bucket === 5 ? "older than 180 days" : `${AGE_BUCKETS[selection.bucket]} days`}`;

  return (
    <div className="inventory-age-page">
      <div className="inventory-age-wrap">
        <section className="inventory-age-panel">
          <header className="inventory-age-panel-head">
            <div>
              <h1 className="inventory-age-title">Inventory age landscape</h1>
              <p className="inventory-age-note">
                One aging scale across all material types. Select a column, row, or cell to pull the matching lots below.
              </p>
            </div>
            <div className="inventory-age-total">
              <div className="inventory-age-total-label">Total stock</div>
              <div className="inventory-age-total-value">{(totalKg / 1000).toFixed(1)} T</div>
            </div>
          </header>

          <section className="inventory-age-card">
            <div className="inventory-age-card-head">
              <span className="inventory-age-pill">
                Stock Age Distribution <span aria-hidden="true">i</span>
              </span>
              <span className="inventory-age-hint">
                Cell shade deepens with quantity · hue deepens with age
              </span>
            </div>

            <p className="inventory-age-scroll-cue">Swipe or scroll to see every age band <span aria-hidden="true">→</span></p>
            <div className="inventory-age-matrix-scroll" tabIndex={0} aria-label="Scrollable stock age distribution">
            <div className="inventory-age-matrix">
              <span />
              {AGE_BUCKETS.map((bucket, index) => (
                <button
                  type="button"
                  key={bucket}
                  className={`inventory-age-matrix-heading ${selection.type === null && selection.bucket === index ? "is-selected" : ""}`}
                  aria-pressed={selection.type === null && selection.bucket === index}
                  onClick={() => setSelection({ type: null, bucket: index })}
                >
                  {bucket}
                  <br />
                  days
                </button>
              ))}
              <span className="inventory-age-matrix-heading inventory-age-total-heading">Total</span>

              {matrix.map((row) => (
                <Fragment key={row.type.id}>
                  <button
                    type="button"
                    className={`inventory-age-row-heading ${selection.bucket === null && selection.type === row.type.id ? "is-selected" : ""}`}
                    aria-pressed={selection.bucket === null && selection.type === row.type.id}
                    onClick={() => setSelection({ type: row.type.id, bucket: null })}
                  >
                    <span className="inventory-age-dot" style={{ background: row.type.dot }} />
                    {row.type.name}
                  </button>
                  {row.cells.map((value, bucket) => {
                    const color = AGE_COLORS[bucket];
                    const alpha = value ? 0.18 + 0.72 * (value / maxCell) : 0;
                    return value ? (
                      <button
                        type="button"
                        key={`${row.type.id}-${bucket}`}
                        className={`inventory-age-cell ${selection.type === row.type.id && selection.bucket === bucket ? "is-selected" : ""}`}
                        aria-pressed={selection.type === row.type.id && selection.bucket === bucket}
                        style={{
                          background: `rgba(${color.rgb}, ${alpha.toFixed(2)})`,
                          color: alpha > 0.55 ? "#fff" : color.text,
                        }}
                        onClick={() => setSelection({ type: row.type.id, bucket })}
                      >
                        <span>{tonnes(value)} T</span>
                        <small>
                          {activeLots.filter((lot) => lot.itemType === row.type.id && ageBucket(lotAge(lot)) === bucket).length} lot(s)
                        </small>
                      </button>
                    ) : (
                      <span className="inventory-age-cell is-empty" key={`${row.type.id}-${bucket}`}>
                        —
                      </span>
                    );
                  })}
                  <span className="inventory-age-row-total">{tonnes(row.total)} T</span>
                </Fragment>
              ))}

              <span className="inventory-age-column-total-label">Bucket total</span>
              {bucketTotals.map((value, index) => (
                <span className="inventory-age-column-total" key={AGE_BUCKETS[index]}>
                  {tonnes(value)} T
                </span>
              ))}
              <span className="inventory-age-column-total inventory-age-grand-total">{(totalKg / 1000).toFixed(1)} T</span>
            </div>
            </div>

            <div className="inventory-age-footer">
              <span>Values in tonnes · lot counts beneath</span>
              <span>Age counted from each lot&apos;s receipt date</span>
            </div>
          </section>

          <section className="inventory-age-card inventory-age-lot-card">
            <div className="inventory-age-filter-head">
              <span className="inventory-age-filter-summary" role="status" aria-live="polite">
                {filterLabel} · <b>{filteredLots.length} {filteredLots.length === 1 ? "lot" : "lots"} · {tonnes(filteredKg)} T</b>
              </span>
              <button
                type="button"
                className="inventory-age-clear"
                aria-pressed={selection.type === null && selection.bucket === null}
                onClick={() => setSelection({ type: null, bucket: null })}
              >
                Show all lots
              </button>
            </div>

            {filteredLots.length ? (
              <div className="inventory-age-lot-list">
                {filteredLots.map((lot) => {
                  const type = ITEM_TYPES.find((itemType) => itemType.id === lot.itemType) || ITEM_TYPES[0];
                  const bucket = ageBucket(lotAge(lot));
                  const color = AGE_COLORS[bucket];
                  return (
                    <div className="inventory-age-lot" key={lot.id}>
                      <span className={`inventory-age-type-chip inventory-age-type-${type.short.toLowerCase()}`}>
                        {type.short}
                      </span>
                      <span className="inventory-age-lot-name">
                        {lot.material?.code || lot.batchLot}
                        <span className="mt-0.5 block text-xs font-normal text-[var(--inventory-ink-2)]">{lot.itemName}</span>
                      </span>
                      <span className="inventory-age-quantity">{formatKg(lot.quantityKg)} kg</span>
                      <span className="inventory-age-age-chip" style={{ background: color.wash, color: color.text }}>
                        {lotAge(lot)} days
                      </span>
                      <span className="inventory-age-rack">{rackLabel(lot)}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="inventory-age-none" role="status">
                {loading ? "Loading inventory lots…" : "No lots in this slice."}
              </div>
            )}
          </section>
        </section>
      </div>
    </div>
  );
}
