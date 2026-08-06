import { formatCurrency, formatNumber } from "@/lib/format";

export type ComparisonPoint = {
  label: string;
  target: number;
  actual: number;
};

export type AgingBucket = {
  label: string;
  value: number;
  count: number;
};

export function getLatestAttainment(points: ComparisonPoint[]) {
  const latest = points.at(-1);
  return latest?.target ? (latest.actual / latest.target) * 100 : 0;
}

function formatTrendValue(value: number) {
  return formatNumber(value, Number.isInteger(value) ? 0 : 1);
}

function formatAxisValue(value: number) {
  return formatNumber(value, 0);
}

function pointX(index: number, count: number, left: number, right: number, width: number) {
  const start = left + 8;
  const end = width - right - 8;
  return count === 1 ? (start + end) / 2 : start + (index / (count - 1)) * (end - start);
}

function pointY(value: number, maxValue: number, top: number, bottom: number, height: number) {
  const plotHeight = height - top - bottom;
  return top + plotHeight - (value / maxValue) * plotHeight;
}

function linePath(values: number[], maxValue: number, width: number, left: number, right: number, top: number, bottom: number) {
  const height = 230;

  return values
    .map((value, index) => {
      const x = pointX(index, values.length, left, right, width);
      const y = pointY(value, maxValue, top, bottom, height);
      return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

export function TrendComparisonChart({
  title,
  description,
  points,
  targetLabel,
  actualLabel,
  unit = "T",
  targetColor = "#a3a9b3",
  actualColor = "#2e9e8b",
  attainmentTone = "coral",
}: {
  title: string;
  description: string;
  points: ComparisonPoint[];
  targetLabel: string;
  actualLabel: string;
  unit?: string;
  targetColor?: string;
  actualColor?: string;
  attainmentTone?: "coral" | "amber" | "teal";
}) {
  const width = 620;
  const height = 230;
  const left = 44;
  const right = 12;
  const top = 16;
  const bottom = 30;
  const maxRawValue = Math.max(0, ...points.flatMap((point) => [point.target, point.actual]));
  const maxValue = maxRawValue || 1;
  const targetPath = linePath(points.map((point) => point.target), maxValue, width, left, right, top, bottom);
  const actualPath = linePath(points.map((point) => point.actual), maxValue, width, left, right, top, bottom);
  const latest = points.at(-1);
  const completion = getLatestAttainment(points);
  const attainmentColor = {
    coral: "#ee6461",
    amber: "#c98518",
    teal: "#2e9e8b",
  }[attainmentTone];
  const targetSuffix = targetLabel.toLowerCase().includes("production") ? "plan" : "target";
  const actualSuffix = actualLabel.toLowerCase().includes("production") ? "recorded" : "";

  return (
    <section
      className="rounded-[20px] border-0 bg-white p-[22px_24px] shadow-[0_1px_2px_rgba(24,28,34,0.04),0_8px_24px_rgba(24,28,34,0.05)]"
      style={{ fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif", letterSpacing: "-0.005em" }}
    >
      <div className="mb-[18px] flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#ededeb] px-[15px] py-[7px] text-[0.87rem] font-semibold text-[#212429]">
            {title}
            <span aria-hidden="true" className="grid h-[15px] w-[15px] place-items-center rounded-full border border-[#a3a9b3] text-[0.56rem] font-semibold leading-none text-[#a3a9b3]">i</span>
          </h2>
          <p className="mt-3 max-w-[52ch] text-[0.76rem] leading-[1.5] text-[#666d78]">{description}</p>
        </div>
        {latest && (
          <div className="shrink-0 text-right">
            <div className="text-[0.63rem] font-semibold uppercase tracking-[0.13em] text-[#a3a9b3]">Latest attainment</div>
            <div className="mt-1 text-[1.55rem] font-semibold tracking-[-0.03em]" style={{ color: attainmentColor }}>
              {formatNumber(completion, 1)}%
            </div>
          </div>
        )}
      </div>

      <div className="mb-1.5 flex flex-wrap gap-[18px] text-[0.76rem] text-[#666d78]">
        <span className="inline-flex items-center gap-[7px]"><i className="h-0 w-4 border-t-[1.6px] border-dashed" style={{ borderColor: targetColor }} />{targetLabel}</span>
        <span className="inline-flex items-center gap-[7px]"><i className="h-0 w-4 border-t-[2.6px] border-solid" style={{ borderColor: actualColor }} />{actualLabel}</span>
      </div>

      {points.length ? (
        <div className="overflow-x-auto">
          <svg
            className="h-auto w-full"
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`${title}: ${targetLabel} ${formatTrendValue(latest?.target || 0)} ${unit}; ${actualLabel} ${formatTrendValue(latest?.actual || 0)} ${unit}`}
          >
            <g stroke="#ededeb" strokeWidth="1">
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = pointY(maxValue * ratio, maxValue, top, bottom, height);
                return <line key={ratio} x1={left} x2={width - right} y1={y} y2={y} />;
              })}
            </g>

            <g fill="#a3a9b3" fontFamily="DM Sans, sans-serif" fontSize="10" textAnchor="end">
              {[1, 0.75, 0.5, 0.25, 0].map((ratio) => {
                const y = pointY(maxValue * ratio, maxValue, top, bottom, height);
                return <text key={ratio} x={left - 8} y={y + 3}>{formatAxisValue(maxValue * ratio)}</text>;
              })}
            </g>

            {points.length > 1 && (
              <>
                <path d={targetPath} fill="none" stroke={targetColor} strokeWidth="1.6" strokeDasharray="5 4" strokeLinecap="round" strokeLinejoin="round" />
                <path d={actualPath} fill="none" stroke={actualColor} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}

            {points.length === 1 && latest && latest.target !== latest.actual && (
              <line
                x1={pointX(0, 1, left, right, width)}
                x2={pointX(0, 1, left, right, width)}
                y1={pointY(Math.max(latest.target, latest.actual), maxValue, top, bottom, height) + 8}
                y2={pointY(Math.min(latest.target, latest.actual), maxValue, top, bottom, height) - 8}
                stroke="#ee6461"
                strokeWidth="1.3"
                strokeDasharray="3 4"
              />
            )}

            {points.map((point, index) => {
              const x = pointX(index, points.length, left, right, width);
              const targetY = pointY(point.target, maxValue, top, bottom, height);
              const actualY = pointY(point.actual, maxValue, top, bottom, height);
              const isLatest = index === points.length - 1;
              const textAnchor = x > width - 90 ? "end" : "middle";
              return (
                <g key={`${point.label}-points`}>
                  <circle cx={x} cy={targetY} r="5.5" fill="white" stroke={targetColor} strokeWidth="1.8">
                    <title>{`${point.label} ${targetLabel}: ${formatTrendValue(point.target)} ${unit}`}</title>
                  </circle>
                  <circle cx={x} cy={actualY} r="5" fill={actualColor} stroke="white" strokeWidth="2">
                    <title>{`${point.label} ${actualLabel}: ${formatTrendValue(point.actual)} ${unit}`}</title>
                  </circle>
                  {isLatest && (
                    <>
                      <text x={x} y={targetY <= top + 28 ? targetY + 20 : targetY - 10} fill="#666d78" fontFamily="DM Sans, sans-serif" fontSize="10.5" fontWeight="600" textAnchor={textAnchor}>
                        {`${formatTrendValue(point.target)} ${unit} ${targetSuffix}`}
                      </text>
                      <text x={x} y={actualY >= height - bottom - 20 ? actualY - 12 : actualY + 20} fill="#212429" fontFamily="DM Sans, sans-serif" fontSize="10.5" fontWeight="600" textAnchor={textAnchor}>
                        {`${formatTrendValue(point.actual)} ${unit}${actualSuffix ? ` ${actualSuffix}` : ""}`}
                      </text>
                    </>
                  )}
                </g>
              );
            })}

            <g fill="#a3a9b3" fontFamily="DM Sans, sans-serif" fontSize="10" textAnchor="middle">
              {points.map((point, index) => {
                const x = pointX(index, points.length, left, right, width);
                return <text key={point.label} x={x} y={height - 8}>{point.label}</text>;
              })}
            </g>
          </svg>
        </div>
      ) : (
        <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-[#ededeb] bg-[#f6f6f4] text-sm text-[#666d78]">
          No approved planning data is available yet.
        </div>
      )}
    </section>
  );
}

export function AgingBreakdown({
  title,
  description,
  buckets,
  valueType,
  accent = "blue",
}: {
  title: string;
  description: string;
  buckets: AgingBucket[];
  valueType: "weight" | "currency";
  accent?: "blue" | "amber";
}) {
  const total = buckets.reduce((sum, bucket) => sum + bucket.value, 0);
  const maxValue = Math.max(0, ...buckets.map((bucket) => bucket.value));
  const fill = accent === "amber" ? "bg-amber-500" : "bg-blue-600";
  const totalLabel = valueType === "currency" ? formatCurrency(total) : `${formatNumber(total / 1000)} T`;

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
        <div>
          <h2 className="font-bold text-slate-950">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">Total</div>
          <div className="mt-0.5 text-lg font-black text-slate-950">{totalLabel}</div>
        </div>
      </div>
      <div className="space-y-4 p-5">
        {buckets.map((bucket) => {
          const width = maxValue ? Math.max(2, (bucket.value / maxValue) * 100) : 0;
          const value = valueType === "currency" ? formatCurrency(bucket.value) : `${formatNumber(bucket.value / 1000)} T`;
          return (
            <div key={bucket.label}>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="font-bold text-slate-700">{bucket.label}</span>
                <span className="text-right text-slate-500"><b className="text-slate-800">{value}</b> · {bucket.count} {bucket.count === 1 ? "record" : "records"}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${fill}`} style={{ width: `${width}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
