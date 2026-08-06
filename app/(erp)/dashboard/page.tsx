import { prisma } from "@/lib/db";
import { buildDashboardKpis } from "@/lib/dashboard-kpis";
import { ExecutiveDashboardKpis } from "@/components/executive-dashboard-kpis";
import { MachineFleetWheel } from "@/components/machine-fleet-wheel";
import { buildMachineFleetModel } from "@/lib/machine-fleet";
import {
  type ComparisonPoint,
  TrendComparisonChart,
} from "@/components/executive-dashboard-charts";
import { ExecutiveDashboardAging } from "@/components/executive-dashboard-aging";
import { RecentControlActivity, type ControlActivityLog } from "@/components/recent-control-activity";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;

function monthBounds(month: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) {
    const start = new Date();
    start.setUTCDate(1);
    start.setUTCHours(0, 0, 0, 0);
    return { start, end: new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1)) };
  }

  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  return {
    start: new Date(Date.UTC(year, monthIndex, 1)),
    end: new Date(Date.UTC(year, monthIndex + 1, 1)),
  };
}

function monthLabel(month: string) {
  const { start } = monthBounds(month);
  return new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" }).format(start);
}

function monthKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function DashboardPage() {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [activeProductionPlan, productionPlans, salesPlans, latestMrp] = await Promise.all([
    prisma.productionPlan.findFirst({
      where: { status: { in: ["APPROVED", "IN_PROGRESS"] } },
      orderBy: { generatedAt: "desc" },
      include: {
        lines: true,
        salesPlan: { include: { lines: true } },
      },
    }),
    prisma.productionPlan.findMany({
      where: { status: { in: ["APPROVED", "IN_PROGRESS", "COMPLETED"] } },
      orderBy: { generatedAt: "desc" },
      take: 30,
      include: {
        lines: true,
        salesPlan: { select: { month: true } },
      },
    }),
    prisma.salesPlan.findMany({
      where: { status: { in: ["FROZEN", "APPROVED"] } },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { lines: true },
    }),
    prisma.mrpRun.findFirst({ orderBy: { runAt: "desc" }, include: { lines: true } }),
  ]);

  const latestSalesPlan = activeProductionPlan?.salesPlan || salesPlans[0];
  const dashboardMonth = latestSalesPlan?.month || monthKey(today);
  const dashboardMonthRange = monthBounds(dashboardMonth);

  const latestPlanByMonth = new Map<string, (typeof productionPlans)[number]>();
  productionPlans.forEach((plan) => {
    if (!latestPlanByMonth.has(plan.salesPlan.month)) latestPlanByMonth.set(plan.salesPlan.month, plan);
  });
  const productionMonths = [...latestPlanByMonth.keys()].sort().slice(-8);

  const latestSalesPlanByMonth = new Map<string, (typeof salesPlans)[number]>();
  salesPlans.forEach((plan) => {
    if (!latestSalesPlanByMonth.has(plan.month)) latestSalesPlanByMonth.set(plan.month, plan);
  });
  const salesMonths = [...latestSalesPlanByMonth.keys()].sort().slice(-8);
  const allTrendMonths = [...new Set([...productionMonths, ...salesMonths, dashboardMonth])].sort();
  const earliestTrendDate = monthBounds(allTrendMonths[0] || dashboardMonth).start;

  const sevenDays = Array.from({ length: 7 }, (_, index) => new Date(today.getTime() - (6 - index) * DAY_MS));

  const [machines, entries, inventory, grades, customerCredits, purchaseOrders, recentAudit, recentAuditCount] = await Promise.all([
    prisma.machine.findMany({
      orderBy: { code: "asc" },
      include: {
        dailyStatuses: {
          where: { date: { gte: sevenDays[0], lt: new Date(today.getTime() + DAY_MS) } },
          orderBy: { date: "asc" },
        },
      },
    }),
    prisma.productionEntry.findMany({
      where: { date: { gte: earliestTrendDate } },
      select: { date: true, machineId: true, outputKg: true, abnormalLoss: true },
    }),
    prisma.inventoryLot.findMany({
      where: { quantityKg: { gt: 0 }, itemType: { in: ["RAW_MATERIAL", "FINISHED_GOODS"] } },
      select: {
        id: true,
        itemType: true,
        quantityKg: true,
        receivedAt: true,
        itemName: true,
        location: true,
        batchLot: true,
        gradeCode: true,
        material: { select: { code: true, name: true, baseRatePerKg: true, primaryVendorName: true } },
      },
    }),
    prisma.grade.findMany({ where: { active: true }, select: { code: true, sellingPricePerKg: true } }),
    prisma.customerCredit.findMany({
      where: { outstandingAmount: { gt: 0 } },
      select: { id: true, invoiceNo: true, customerName: true, invoiceDate: true, dueDate: true, outstandingAmount: true, status: true },
    }),
    prisma.purchaseOrder.findMany({
      where: { status: { in: ["OPEN", "PARTIALLY_RECEIVED"] } },
      orderBy: { orderDate: "desc" },
      include: {
        vendor: { select: { name: true } },
        lines: { select: { quantityKg: true, receivedKg: true } },
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.auditLog.count(),
  ]);

  const monthEntries = entries.filter((entry) => entry.date >= dashboardMonthRange.start && entry.date < dashboardMonthRange.end);
  const weekEntries = entries.filter((entry) => entry.date >= sevenDays[0] && entry.date < new Date(today.getTime() + DAY_MS));
  const salesTon = latestSalesPlan?.lines.reduce((sum, line) => sum + line.quantityTon, 0) || 0;
  const outputKg = monthEntries.reduce((sum, entry) => sum + entry.outputKg, 0);
  const rawMaterialLots = inventory.filter((lot) => lot.itemType === "RAW_MATERIAL");
  const materialKg = rawMaterialLots.reduce((sum, lot) => sum + lot.quantityKg, 0);
  const abnormal = monthEntries.filter((entry) => entry.abnormalLoss);
  const estimatedMrpCost = latestMrp?.lines.reduce((sum, line) => sum + line.estimatedCost, 0) || 0;
  const gradeRateByCode = new Map(grades.map((grade) => [grade.code, grade.sellingPricePerKg]));
  const inventoryRows = inventory.map((lot) => {
    const valuePerKg = lot.material?.baseRatePerKg || (lot.gradeCode ? gradeRateByCode.get(lot.gradeCode) || 0 : 0);
    return {
      id: lot.id,
      itemType: lot.itemType === "RAW_MATERIAL" ? "RAW_MATERIAL" as const : "FINISHED_GOODS" as const,
      itemName: lot.material?.name || lot.itemName,
      code: lot.material?.code || lot.gradeCode || lot.itemName,
      lot: lot.batchLot,
      quantityKg: lot.quantityKg,
      value: lot.quantityKg * valuePerKg,
      ageDays: Math.max(0, Math.floor((today.getTime() - lot.receivedAt.getTime()) / DAY_MS)),
      location: lot.location,
      supplier: lot.material?.primaryVendorName || "",
      status: lot.location ? "Assigned" as const : "Unassigned" as const,
    };
  });
  const debtorRows = customerCredits.map((credit) => ({
    id: credit.id,
    party: credit.customerName,
    partyCode: "Customer credit",
    document: credit.invoiceNo,
    detail: `Issued ${credit.invoiceDate.toISOString().slice(0, 10)}`,
    date: credit.invoiceDate.toISOString(),
    dueDate: credit.dueDate.toISOString(),
    outstanding: credit.outstandingAmount,
    ageDays: Math.floor((today.getTime() - credit.dueDate.getTime()) / DAY_MS),
    status: credit.status,
  }));
  const creditorRows = purchaseOrders.map((purchaseOrder) => {
    const orderedKg = purchaseOrder.lines.reduce((sum, line) => sum + line.quantityKg, 0);
    const receivedKg = purchaseOrder.lines.reduce((sum, line) => sum + line.receivedKg, 0);
    const outstanding = purchaseOrder.status === "PARTIALLY_RECEIVED" && orderedKg > 0
      ? purchaseOrder.totalAmount * Math.max(0, 1 - receivedKg / orderedKg)
      : purchaseOrder.totalAmount;
    return {
      id: purchaseOrder.id,
      party: purchaseOrder.vendor.name,
      partyCode: `${purchaseOrder.lines.length} material line${purchaseOrder.lines.length === 1 ? "" : "s"}`,
      document: purchaseOrder.number,
      detail: purchaseOrder.status === "PARTIALLY_RECEIVED" ? "Partially received" : "Open purchase order",
      date: purchaseOrder.orderDate.toISOString(),
      dueDate: purchaseOrder.expectedDate.toISOString(),
      outstanding,
      ageDays: Math.floor((today.getTime() - purchaseOrder.expectedDate.getTime()) / DAY_MS),
      status: purchaseOrder.status,
    };
  });
  const activityLogs: ControlActivityLog[] = recentAudit.map((log) => ({
    id: log.id,
    createdAt: log.createdAt.toISOString(),
    userName: log.user?.name || "System",
    userMeta: log.user?.email || "System process",
    action: log.action,
    entityType: log.entityType,
    summary: log.summary,
  }));
  const dashboardKpis = buildDashboardKpis({
    salesTon,
    salesPlanName: latestSalesPlan?.name,
    netPurchaseTon: (latestMrp?.totalNetKg || 0) / 1000,
    estimatedCost: estimatedMrpCost,
    rawMaterialTon: materialKg / 1000,
    activeLots: rawMaterialLots.length,
    monthlyOutputTon: outputKg / 1000,
    periodLabel: monthLabel(dashboardMonth),
    abnormalCount: abnormal.length,
  });

  const productionTrend: ComparisonPoint[] = productionMonths.map((month) => {
    const plan = latestPlanByMonth.get(month);
    return {
      label: monthLabel(month),
      target: plan?.lines.reduce((sum, line) => sum + line.plannedQtyTon, 0) || 0,
      actual: entries
        .filter((entry) => monthKey(entry.date) === month)
        .reduce((sum, entry) => sum + entry.outputKg / 1000, 0),
    };
  });

  const salesTrend: ComparisonPoint[] = salesMonths.map((month) => {
    const plan = latestSalesPlanByMonth.get(month);
    return {
      label: monthLabel(month),
      target: plan?.lines.reduce((sum, line) => sum + line.quantityTon, 0) || 0,
      actual: plan?.lines.reduce((sum, line) => sum + line.actualTon, 0) || 0,
    };
  });

  const weeklyTargetByMachine = new Map<string, number>();
  activeProductionPlan?.lines.forEach((line) => {
    if (line.date >= sevenDays[0] && line.date < new Date(today.getTime() + DAY_MS)) {
      weeklyTargetByMachine.set(line.machineId, (weeklyTargetByMachine.get(line.machineId) || 0) + line.plannedQtyTon);
    }
  });
  const weeklyActualByMachine = new Map<string, number>();
  weekEntries.forEach((entry) => {
    weeklyActualByMachine.set(entry.machineId, (weeklyActualByMachine.get(entry.machineId) || 0) + entry.outputKg / 1000);
  });
  const machineFleet = buildMachineFleetModel(machines.map((machine) => ({
    id: machine.id,
    code: machine.code,
    name: machine.name,
    status: machine.status,
    dailyStatuses: machine.dailyStatuses,
    actualTon: weeklyActualByMachine.get(machine.id) || 0,
    targetTon: weeklyTargetByMachine.get(machine.id) || 0,
  })), sevenDays);

  return (
    <>
      <ExecutiveDashboardKpis kpis={dashboardKpis} />

      <MachineFleetWheel model={machineFleet} dates={sevenDays} periodLabel={monthLabel(dashboardMonth)} />

      <section className="mt-5 rounded-[26px] bg-[#f6f6f4] p-[18px] sm:p-[26px]" aria-label="Dashboard performance and ageing">
        <div className="grid gap-4 md:grid-cols-2">
          <TrendComparisonChart
            title="Production Performance"
            description="Monthly approved production plan compared with recorded shop-floor output."
            points={productionTrend}
            targetLabel="Target production"
            actualLabel="Actual production"
          />
          <TrendComparisonChart
            title="Sales Performance"
            description="Frozen sales demand compared with the actual dispatched tonnage captured in the sales plan."
            points={salesTrend}
            targetLabel="Target sales"
            actualLabel="Actual sales"
            attainmentTone="amber"
          />
          <ExecutiveDashboardAging inventoryRows={inventoryRows} debtors={debtorRows} creditors={creditorRows} />
        </div>
      </section>

      <RecentControlActivity logs={activityLogs} totalCount={recentAuditCount} today={today.toISOString()} />
    </>
  );
}
