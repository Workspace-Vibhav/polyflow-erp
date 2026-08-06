export type MachineWheelStatus = "RUNNING" | "IDLE" | "BREAKDOWN";

export type MachineFleetDay = {
  key: string;
  date: Date;
  status: MachineWheelStatus;
};

export type MachineFleetInput = {
  id: string;
  code: string;
  name: string;
  status: string;
  dailyStatuses: Array<{ date: Date; status: string }>;
  actualTon: number;
  targetTon: number;
};

export type MachineFleetMachine = MachineFleetInput & {
  days: MachineFleetDay[];
  attainmentPct: number;
  breakdownCount: number;
  idleCount: number;
};

export type MachineFleetModel = {
  machines: MachineFleetMachine[];
  exceptions: MachineFleetMachine[];
  totalActualTon: number;
  totalTargetTon: number;
  attainmentPct: number;
};

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function round(value: number, decimals = 1) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function normalizeStatus(status: string): MachineWheelStatus {
  if (status === "RUNNING") return "RUNNING";
  if (status === "BREAKDOWN" || status === "MAINTENANCE") return "BREAKDOWN";
  return "IDLE";
}

function fallbackStatus(status: string) {
  return normalizeStatus(status);
}

export function buildMachineFleetModel(machines: MachineFleetInput[], dates: Date[]): MachineFleetModel {
  const normalizedMachines = machines.map((machine) => {
    const statusByDate = new Map(machine.dailyStatuses.map((status) => [dayKey(status.date), normalizeStatus(status.status)]));
    const days = dates.map((date) => {
      const key = dayKey(date);
      return { key, date, status: statusByDate.get(key) || fallbackStatus(machine.status) };
    });
    const breakdownCount = days.filter((day) => day.status === "BREAKDOWN").length;
    const idleCount = days.filter((day) => day.status === "IDLE").length;
    const attainmentPct = machine.targetTon > 0 ? round((machine.actualTon / machine.targetTon) * 100) : 0;

    return { ...machine, days, attainmentPct, breakdownCount, idleCount };
  });

  const totalActualTon = normalizedMachines.reduce((sum, machine) => sum + machine.actualTon, 0);
  const totalTargetTon = normalizedMachines.reduce((sum, machine) => sum + machine.targetTon, 0);
  const attainmentPct = totalTargetTon > 0 ? round((totalActualTon / totalTargetTon) * 100) : 0;
  const exceptions = [...normalizedMachines].sort((left, right) => {
    if (right.breakdownCount !== left.breakdownCount) return right.breakdownCount - left.breakdownCount;
    if (left.attainmentPct !== right.attainmentPct) return left.attainmentPct - right.attainmentPct;
    if (right.idleCount !== left.idleCount) return right.idleCount - left.idleCount;
    return left.code.localeCompare(right.code);
  });

  return { machines: normalizedMachines, exceptions, totalActualTon, totalTargetTon, attainmentPct };
}
