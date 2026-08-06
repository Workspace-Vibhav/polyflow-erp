"use client";

import { useMemo, useState } from "react";

export type ControlActivityLog = {
  id: string;
  createdAt: string;
  userName: string;
  userMeta: string;
  action: string;
  entityType: string;
  summary: string;
};

export function getActivityActionLabel(action: string) {
  const normalized = action.trim().toUpperCase();
  if (normalized === "LOGIN") return "Login";
  if (["CREATE", "ADD_LINE"].includes(normalized)) return "Create";
  if (["GENERATE", "RUN_MRP", "GENERATE_MRP", "GENERATE_PRODUCTION_PLAN"].includes(normalized)) return "Generate";
  if (["FREEZE", "REOPEN"].includes(normalized)) return normalized === "REOPEN" ? "Reopen" : "Freeze";
  if (normalized.includes("DELETE")) return "Delete";
  if (normalized === "APPROVE") return "Approve";
  return normalized.toLowerCase().replace(/(^|_)([a-z])/g, (_, prefix: string, letter: string) => `${prefix ? " " : ""}${letter.toUpperCase()}`);
}

export function getActivityInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatTime(date: Date) {
  const hours = date.getHours();
  const period = hours >= 12 ? "pm" : "am";
  const hour = hours % 12 || 12;
  return { time: `${hour}:${String(date.getMinutes()).padStart(2, "0")}`, period };
}

function formatDay(date: Date, todayKey: string) {
  const key = dateKey(date);
  const today = new Date(`${todayKey}T00:00:00`);
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const shortDate = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(date);
  if (key === todayKey) return `Today · ${shortDate}`;
  if (key === dateKey(yesterday)) return `Yesterday · ${shortDate}`;
  return shortDate;
}

function formatDateRange(older: Date, newer: Date) {
  const from = formatTime(older);
  const to = formatTime(newer);
  return `${from.time}–${to.time}`;
}

function actionClass(action: string) {
  const label = getActivityActionLabel(action).toLowerCase();
  if (label === "login") return "bg-[#f2f3f1] text-[#666d78]";
  if (label === "create") return "bg-[#eaf4f1] text-[#1f7a6a]";
  if (label === "generate") return "bg-[#fbf0dc] text-[#b27716]";
  if (label === "freeze" || label === "approve") return "bg-[#ecf1f7] text-[#4a6fa5]";
  if (label === "delete") return "bg-[#fbeae9] text-[#c33d3a]";
  return "bg-[#f1f1ef] text-[#666d78]";
}

function userAvatarClass(userName: string) {
  return userName.toLowerCase().includes("system")
    ? "bg-[#eaf4f1] text-[#2e9e8b]"
    : "bg-[#fbf0dc] text-[#b27716]";
}

function FilterChip({ label, value, options, onChange }: { label: string; value: string; options: Array<{ value: string; label: string }>; onChange: (value: string) => void }) {
  return (
    <label className="flex items-center gap-2 rounded-full border border-[#ededeb] bg-white py-1.5 pl-[13px] pr-2 text-[0.78rem] font-medium text-[#212429]">
      <span className="text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[#a3a9b3]">{label}</span>
      <span className="relative">
        <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="appearance-none bg-transparent pr-4 text-[0.78rem] font-medium outline-none">
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <span aria-hidden="true" className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[0.7rem] text-[#a3a9b3]">⌄</span>
      </span>
    </label>
  );
}

function ActivityRow({ log }: { log: ControlActivityLog }) {
  const date = new Date(log.createdAt);
  const { time, period } = formatTime(date);
  const action = getActivityActionLabel(log.action);
  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-2 border-t border-[#ededeb] px-6 py-[11px] hover:bg-[#fbfbfa] md:grid-cols-[74px_200px_108px_138px_minmax(0,1fr)] md:gap-[14px]">
      <span className="whitespace-nowrap text-[0.78rem] text-[#666d78]">{time}<span className="ml-px text-[0.68rem] text-[#a3a9b3]">{period}</span></span>
      <span className="flex min-w-0 items-center gap-[9px]">
        <span className={`grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full text-[0.62rem] font-semibold ${userAvatarClass(log.userName)}`}>{getActivityInitials(log.userName)}</span>
        <span className="min-w-0">
          <span className="block truncate text-[0.8rem] font-semibold text-[#212429]">{log.userName}</span>
          <span className="block truncate text-[0.68rem] text-[#a3a9b3]">{log.userMeta}</span>
        </span>
      </span>
      <span className={`hidden items-center gap-1.5 justify-self-start whitespace-nowrap rounded-full px-2.5 py-[3px] pl-2 text-[0.66rem] font-semibold tracking-[0.06em] md:inline-flex ${actionClass(log.action)}`}><i className="h-1.5 w-1.5 rounded-full bg-current" />{action}</span>
      <span className={`hidden justify-self-start whitespace-nowrap rounded-md px-2 py-[3px] text-[0.72rem] font-semibold md:inline ${log.entityType === "User" ? "bg-transparent pl-0 font-normal text-[#a3a9b3]" : "bg-[#f4f4f2] text-[#666d78]"}`}>{log.entityType}</span>
      <span className="min-w-0 truncate text-[0.8rem] text-[#666d78]">{log.summary}</span>
    </div>
  );
}

function RepeatRow({ logs }: { logs: ControlActivityLog[] }) {
  const older = new Date(logs.at(-1)?.createdAt || logs[0].createdAt);
  const newer = new Date(logs[0].createdAt);
  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-2 border-t border-[#ededeb] bg-[#fcfcfa] px-6 py-[9px] md:grid-cols-[74px_minmax(0,1fr)] md:gap-[14px]">
      <span className="whitespace-nowrap text-[0.76rem] text-[#a3a9b3]">{formatDateRange(older, newer)}<span className="ml-px text-[0.68rem]">{formatTime(newer).period}</span></span>
      <span className="text-[0.76rem] text-[#a3a9b3]"><b className="font-semibold text-[#666d78]">{logs.length} more sign-ins</b> by {logs[0].userName} <a className="ml-2 text-[0.74rem] font-semibold text-[#2e9e8b] no-underline hover:underline" href="/reports">Show</a></span>
    </div>
  );
}

function collapseRepeatedLogins(logs: ControlActivityLog[]) {
  const items: Array<{ kind: "log"; log: ControlActivityLog } | { kind: "repeat"; logs: ControlActivityLog[] }> = [];
  let index = 0;
  while (index < logs.length) {
    const current = logs[index];
    items.push({ kind: "log", log: current });
    if (getActivityActionLabel(current.action) === "Login") {
      const repeats: ControlActivityLog[] = [];
      let next = index + 1;
      while (next < logs.length && getActivityActionLabel(logs[next].action) === "Login" && logs[next].userName === current.userName) {
        repeats.push(logs[next]);
        next += 1;
      }
      if (repeats.length) items.push({ kind: "repeat", logs: repeats });
      index = next;
    } else {
      index += 1;
    }
  }
  return items;
}

export function RecentControlActivity({ logs, totalCount = logs.length, today }: { logs: ControlActivityLog[]; totalCount?: number; today: string }) {
  const [user, setUser] = useState("");
  const [action, setAction] = useState("");
  const [range, setRange] = useState("7");

  const userOptions = useMemo(() => Array.from(new Set(logs.map((log) => log.userName))).sort().map((name) => ({ value: name, label: name })), [logs]);
  const actionOptions = useMemo(() => Array.from(new Set(logs.map((log) => getActivityActionLabel(log.action)))).sort().map((value) => ({ value, label: value })), [logs]);
  const visibleLogs = useMemo(() => {
    const cutoff = new Date(today).getTime() - Number(range) * 24 * 60 * 60 * 1000;
    return logs.filter((log) => {
      const createdAt = new Date(log.createdAt).getTime();
      return createdAt >= cutoff && (!user || log.userName === user) && (!action || getActivityActionLabel(log.action) === action);
    });
  }, [action, logs, range, today, user]);
  const dayGroups = useMemo(() => {
    const groups = new Map<string, ControlActivityLog[]>();
    visibleLogs.forEach((log) => {
      const key = dateKey(new Date(log.createdAt));
      groups.set(key, [...(groups.get(key) || []), log]);
    });
    return [...groups.entries()];
  }, [visibleLogs]);

  return (
    <section className="mt-5 rounded-[26px] bg-[#f6f6f4] p-[26px]" style={{ fontFamily: "var(--font-dm-sans), 'DM Sans', sans-serif", letterSpacing: "-0.005em" }}>
      <div className="overflow-hidden rounded-[20px] bg-white shadow-[0_1px_2px_rgba(24,28,34,0.04),0_8px_24px_rgba(24,28,34,0.05)]">
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 pb-4 pt-5">
          <div>
            <h2 className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#ededeb] px-[15px] py-[7px] text-[0.87rem] font-semibold text-[#212429]">
              Recent Control Activity
              <span aria-hidden="true" className="grid h-[15px] w-[15px] place-items-center rounded-full border border-[#a3a9b3] text-[0.56rem] font-semibold leading-none text-[#a3a9b3]">i</span>
            </h2>
            <p className="mt-3 text-[0.76rem] text-[#666d78]">Audited changes across planning and operations.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <FilterChip label="User" value={user} onChange={setUser} options={[{ value: "", label: "All users" }, ...userOptions]} />
            <FilterChip label="Action" value={action} onChange={setAction} options={[{ value: "", label: "All actions" }, ...actionOptions]} />
            <FilterChip label="Range" value={range} onChange={setRange} options={[{ value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }]} />
          </div>
        </div>

        {dayGroups.map(([key, group]) => {
          const date = new Date(group[0].createdAt);
          return (
            <div key={key}>
              <div className="flex items-center gap-3 px-6 pb-1.5 pt-[14px]">
                <span className="whitespace-nowrap text-[0.66rem] font-semibold uppercase tracking-[0.13em] text-[#a3a9b3]">{formatDay(date, dateKey(new Date(today)))}</span>
                <span className="h-px flex-1 bg-[#ededeb]" />
                <span className="text-[0.68rem] text-[#a3a9b3]">{group.length} {group.length === 1 ? "event" : "events"}</span>
              </div>
              {collapseRepeatedLogins(group).map((item, index) => item.kind === "log" ? <ActivityRow key={item.log.id} log={item.log} /> : <RepeatRow key={`${key}-repeat-${index}`} logs={item.logs} />)}
            </div>
          );
        })}

        {!visibleLogs.length && <div className="border-t border-[#ededeb] px-6 py-12 text-center text-sm text-[#666d78]">No audit activity matches these filters.</div>}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ededeb] bg-[#fcfcfa] px-6 py-[13px] text-[0.74rem] text-[#a3a9b3]">
          <span>Showing {visibleLogs.length} of {totalCount} events · retained 24 months</span>
          <a href="/reports" className="font-semibold text-[#2e9e8b] no-underline hover:underline">View full audit log →</a>
        </div>
      </div>
    </section>
  );
}
