import { formatNumber } from "@/lib/format";
import type { MachineFleetMachine, MachineFleetModel, MachineWheelStatus } from "@/lib/machine-fleet";

const COLORS: Record<MachineWheelStatus, string> = {
  RUNNING: "#2e9e8b",
  IDLE: "#e9a02f",
  BREAKDOWN: "#ee6461",
};

const statusLabel: Record<MachineWheelStatus, string> = {
  RUNNING: "Running",
  IDLE: "Idle / stopped",
  BREAKDOWN: "Breakdown",
};

const CENTER = { x: 470, y: 440 };
const INNER_RADIUS = 118;
const OUTER_RADIUS = 320;
const RING_COUNT = 7;
const SPOKE_START_RADIUS = 96;
const SPOKE_END_RADIUS = 334;
const BAR_START_RADIUS = 352;
const BAR_LENGTH = 46;
const LABEL_RADIUS = 410;

function pointAt(radius: number, angle: number) {
  return {
    x: CENTER.x + Math.cos(angle) * radius,
    y: CENTER.y + Math.sin(angle) * radius,
  };
}

function formatDay(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}

function weekday(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(date);
}

function joinDays(days: string[]) {
  if (days.length <= 1) return days[0] || "the week";
  return days.join(", ");
}

function exceptionReason(machine: MachineFleetMachine) {
  const breakdownDays = machine.days.filter((day) => day.status === "BREAKDOWN").map((day) => weekday(day.date));
  const idleDays = machine.days.filter((day) => day.status === "IDLE").map((day) => weekday(day.date));

  if (breakdownDays.length && idleDays.length) {
    return `Idle ${joinDays(idleDays)}, breakdown ${joinDays(breakdownDays)}`;
  }
  if (breakdownDays.length) {
    return `Breakdown ${joinDays(breakdownDays)} · ${breakdownDays.length} ${breakdownDays.length === 1 ? "day" : "days"} lost`;
  }
  if (idleDays.length) return `Idle ${joinDays(idleDays)}`;
  return `At ${formatNumber(machine.attainmentPct, 0)}% of weekly target`;
}

function exceptionTone(attainmentPct: number) {
  return attainmentPct < 70 ? "text-[#ee6461]" : "text-[#c98518]";
}

function labelAnchor(x: number) {
  if (x < CENTER.x - 12) return "end" as const;
  if (x > CENTER.x + 12) return "start" as const;
  return "middle" as const;
}

function statusCounts(model: MachineFleetModel) {
  return model.machines.reduce(
    (counts, machine) => {
      const status = machine.days.at(-1)?.status || "IDLE";
      counts[status] += 1;
      return counts;
    },
    { RUNNING: 0, IDLE: 0, BREAKDOWN: 0 } as Record<MachineWheelStatus, number>,
  );
}

function WheelMachine({ machine, index, machineCount }: { machine: MachineFleetMachine; index: number; machineCount: number }) {
  const angle = -Math.PI / 2 + (index / machineCount) * Math.PI * 2;
  const lineStart = pointAt(SPOKE_START_RADIUS, angle);
  const lineEnd = pointAt(SPOKE_END_RADIUS, angle);
  const barStart = pointAt(BAR_START_RADIUS, angle);
  const barEnd = pointAt(BAR_START_RADIUS + BAR_LENGTH, angle);
  const actualBarEnd = pointAt(BAR_START_RADIUS + Math.min(machine.attainmentPct, 100) / 100 * BAR_LENGTH, angle);
  const label = pointAt(LABEL_RADIUS, angle);
  const anchor = labelAnchor(label.x);
  const radiusStep = machine.days.length > 1 ? (OUTER_RADIUS - INNER_RADIUS) / (machine.days.length - 1) : 0;

  return (
    <g>
      <line x1={lineStart.x} y1={lineStart.y} x2={lineEnd.x} y2={lineEnd.y} stroke="#d9dad6" strokeWidth="1.2" />
      {machine.days.map((day, dayIndex) => {
        const point = pointAt(INNER_RADIUS + dayIndex * radiusStep, angle);
        const radius = day.status === "RUNNING" ? 5 : 6.5;
        return (
          <circle key={day.key} cx={point.x} cy={point.y} r={radius} fill={COLORS[day.status]}>
            <title>{`${machine.code} · ${formatDay(day.date)} · ${statusLabel[day.status]}`}</title>
          </circle>
        );
      })}
      <line x1={barStart.x} y1={barStart.y} x2={barEnd.x} y2={barEnd.y} stroke="#e2e3e0" strokeWidth="7" strokeLinecap="round" />
      <line x1={barStart.x} y1={barStart.y} x2={actualBarEnd.x} y2={actualBarEnd.y} stroke={machine.attainmentPct >= 85 ? COLORS.RUNNING : machine.attainmentPct >= 70 ? COLORS.IDLE : COLORS.BREAKDOWN} strokeWidth="7" strokeLinecap="round">
        <title>{`${machine.code} · ${formatNumber(machine.actualTon)} of ${formatNumber(machine.targetTon)} T this week (${formatNumber(machine.attainmentPct, 0)}%)`}</title>
      </line>
      <text x={label.x} y={label.y - 5} fill="#212429" fontSize="13" fontWeight="600" fontFamily="DM Sans, sans-serif" textAnchor={anchor}>{machine.code}</text>
      <text x={label.x} y={label.y + 11} fill="#8f969f" fontSize="11" fontFamily="DM Sans, sans-serif" textAnchor={anchor}>{`${formatNumber(machine.actualTon, 0)} / ${formatNumber(machine.targetTon, 0)} T`}</text>
    </g>
  );
}

export function MachineFleetWheel({ model, dates, periodLabel }: { model: MachineFleetModel; dates: Date[]; periodLabel: string }) {
  const counts = statusCounts(model);
  const topExceptions = model.exceptions.slice(0, 3);
  const exceptionIds = new Set(topExceptions.map((machine) => machine.id));
  const otherMachines = model.machines.filter((machine) => !exceptionIds.has(machine.id));
  const weekStart = dates[0];
  const weekEnd = dates.at(-1);
  const dateRange = weekStart && weekEnd ? `${formatDay(weekStart)} to ${formatDay(weekEnd)}` : "the selected week";

  return (
    <section className="mt-5 overflow-hidden rounded-[26px] border-0 bg-[#f6f6f4] p-5 shadow-none" aria-labelledby="machine-fleet-title">
      <div className="flex flex-wrap items-start justify-between gap-4 px-1 pb-5">
        <div>
          <h2 id="machine-fleet-title" className="text-[1.35rem] font-semibold tracking-tight text-[#212429]">Machine fleet · last 7 days</h2>
          <p className="mt-1 max-w-[60ch] text-xs leading-5 text-[#666d78]">Each spoke is a machine. Dots walk outward across the week, colored by that day&apos;s status. The bar at the tip is weekly output against target for {periodLabel}.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold text-[#666d78]" aria-label="Machine status legend">
          {(["RUNNING", "IDLE", "BREAKDOWN"] as MachineWheelStatus[]).map((status) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS[status] }} aria-hidden="true" />
              {statusLabel[status]}
            </span>
          ))}
          <span className="inline-flex items-center gap-2 border-l border-[#e2e3e0] pl-3">
            <i className="h-1.5 w-[18px] rounded-full bg-gradient-to-r from-[#2e9e8b] from-[70%] to-[#e2e3e0] to-[70%]" aria-hidden="true" />
            Weekly attainment
          </span>
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="overflow-x-auto rounded-[20px] bg-white p-2 shadow-[0_1px_2px_rgba(24,28,34,.04),0_8px_24px_rgba(24,28,34,.05)]">
          {model.machines.length ? (
            <svg className="h-auto min-w-[720px] w-full" viewBox="0 0 940 900" role="img" aria-labelledby="machine-wheel-description">
              <title id="machine-wheel-description">Machine wheel: each spoke is a machine, seven dots show the last seven days by status, and the bar at each tip shows weekly attainment.</title>
              {Array.from({ length: RING_COUNT }, (_, index) => (
                <circle key={index} cx={CENTER.x} cy={CENTER.y} r={INNER_RADIUS + index * ((OUTER_RADIUS - INNER_RADIUS) / (RING_COUNT - 1))} fill="none" stroke="#ededeb" strokeWidth="1" />
              ))}
              {model.machines.map((machine, index) => <WheelMachine key={machine.id} machine={machine} index={index} machineCount={model.machines.length} />)}
              <circle cx={CENTER.x} cy={CENTER.y} r="104" fill="white" stroke="#ededeb" strokeWidth="1" />
              <text x={CENTER.x} y={CENTER.y - 38} textAnchor="middle" fill="#a3a9b3" fontSize="11" fontWeight="700" fontFamily="DM Sans, sans-serif" letterSpacing="1.2">7-DAY OUTPUT</text>
              <text x={CENTER.x} y={CENTER.y + 7} textAnchor="middle" fill="#212429" fontSize="30" fontWeight="700" fontFamily="DM Sans, sans-serif">{formatNumber(model.totalActualTon, 0)} T</text>
              <text x={CENTER.x} y={CENTER.y + 30} textAnchor="middle" fill="#666d78" fontSize="12" fontFamily="DM Sans, sans-serif">of {formatNumber(model.totalTargetTon, 0)} T planned</text>
              <text x={CENTER.x} y={CENTER.y + 51} textAnchor="middle" fill="#8f969f" fontSize="10.5" fontFamily="DM Sans, sans-serif">{`${counts.RUNNING} running · ${counts.IDLE} idle · ${counts.BREAKDOWN} down · ${formatNumber(model.attainmentPct, 0)}%`}</text>
            </svg>
          ) : (
            <div className="flex min-h-[420px] items-center justify-center text-sm text-[#666d78]">No machines have been configured.</div>
          )}
        </div>

        <aside className="flex flex-col gap-4" aria-label="Machine fleet guidance and exceptions">
          <section className="rounded-[20px] bg-white p-5 shadow-[0_1px_2px_rgba(24,28,34,.04),0_8px_24px_rgba(24,28,34,.05)]">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#ededeb] px-3.5 py-1.5 text-sm font-semibold text-[#212429]">Read the wheel <i className="grid h-4 w-4 place-items-center rounded-full border border-[#a3a9b3] text-[10px] font-semibold not-italic text-[#8f969f]" aria-hidden="true">i</i></div>
            <div className="text-xs leading-6 text-[#666d78]">
              <div className="flex gap-2 border-t border-[#ededeb] py-2 first:border-t-0 first:pt-0"><span className="w-5 shrink-0 text-[#a3a9b3]">→</span><span><b className="font-semibold text-[#212429]">Inner to outer</b> is {dateRange} — the latest day sits at the rim.</span></div>
              <div className="flex gap-2 border-t border-[#ededeb] py-2"><span className="w-5 shrink-0 text-[#a3a9b3]">●</span><span><b className="font-semibold text-[#212429]">Big dots</b> mark idle or breakdown days, so trouble reads at a glance.</span></div>
              <div className="flex gap-2 border-t border-[#ededeb] py-2"><span className="w-5 shrink-0 text-[#a3a9b3]">—</span><span><b className="font-semibold text-[#212429]">Tip bar</b> fills with the week&apos;s attainment against target. Teal ≥85%, amber ≥70%, coral below.</span></div>
              <div className="flex gap-2 border-t border-[#ededeb] py-2 pb-0"><span className="w-5 shrink-0 text-[#a3a9b3]">○</span><span><b className="font-semibold text-[#212429]">Hub</b> totals the whole fleet for the week.</span></div>
            </div>
          </section>

          <section className="rounded-[20px] bg-white p-5 shadow-[0_1px_2px_rgba(24,28,34,.04),0_8px_24px_rgba(24,28,34,.05)]">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#ededeb] px-3.5 py-1.5 text-sm font-semibold text-[#212429]">Drag on the week <i className="grid h-4 w-4 place-items-center rounded-full border border-[#a3a9b3] text-[10px] font-semibold not-italic text-[#8f969f]" aria-hidden="true">i</i></div>
            <div>
              {topExceptions.map((machine) => (
                <div key={machine.id} className="flex items-center justify-between gap-3 border-t border-[#ededeb] py-2.5 first:border-t-0 first:pt-0">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#212429]">{machine.code} · {machine.name}</div>
                    <div className="mt-0.5 text-xs text-[#8f969f]">{exceptionReason(machine)}</div>
                  </div>
                  <strong className={`shrink-0 text-sm font-semibold ${exceptionTone(machine.attainmentPct)}`}>{formatNumber(machine.attainmentPct, 0)}%</strong>
                </div>
              ))}
              {!topExceptions.length && <div className="border-t border-[#ededeb] pt-3 text-xs text-[#666d78]">No machine exceptions are recorded for this week.</div>}
              <div className="mt-1 border-t border-[#ededeb] pt-3 text-xs leading-5 text-[#666d78]">The other {otherMachines.length} machine{otherMachines.length === 1 ? "" : "s"} {otherMachines.length === 1 ? "ran" : "ran"} at <b className="font-semibold text-[#212429]">85%+</b>. Fleet week: <b className="font-semibold text-[#212429]">{formatNumber(model.totalActualTon, 0)} of {formatNumber(model.totalTargetTon, 0)} T · {formatNumber(model.attainmentPct, 0)}%.</b></div>
            </div>
          </section>
        </aside>
      </div>
    </section>
  );
}
