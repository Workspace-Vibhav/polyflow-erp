export type AgingBand = {
  key: string;
  label: string;
  minAge: number;
  maxAge: number;
};

export type AgingBandSummary = AgingBand & {
  count: number;
  total: number;
};

export const INVENTORY_AGE_BANDS: readonly AgingBand[] = [
  { key: "0-30", label: "≤ 30 days", minAge: 0, maxAge: 30 },
  { key: "31-60", label: "31–60 days", minAge: 31, maxAge: 60 },
  { key: "61-90", label: "61–90 days", minAge: 61, maxAge: 90 },
  { key: "91-120", label: "91–120 days", minAge: 91, maxAge: 120 },
  { key: "121-180", label: "121–180 days", minAge: 121, maxAge: 180 },
  { key: "181-plus", label: "> 180 days", minAge: 181, maxAge: Number.POSITIVE_INFINITY },
];

export const FINANCIAL_AGE_BANDS: readonly AgingBand[] = [
  { key: "not-due", label: "Not yet due", minAge: Number.NEGATIVE_INFINITY, maxAge: 0 },
  ...INVENTORY_AGE_BANDS,
];

export function summarizeAgingBands<T extends { ageDays: number }>(
  rows: readonly T[],
  bands: readonly AgingBand[],
  valueFor: (row: T) => number,
): AgingBandSummary[] {
  return bands.map((band) => {
    const matchingRows = rows.filter(
      (row) => row.ageDays >= band.minAge && row.ageDays <= band.maxAge,
    );

    return {
      ...band,
      count: matchingRows.length,
      total: matchingRows.reduce((sum, row) => sum + valueFor(row), 0),
    };
  });
}
