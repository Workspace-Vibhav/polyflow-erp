import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const gradeMetadata = [
  ["G1", "PP Homopolymer", "White", 3],
  ["G2", "PP Homopolymer", "Natural", 2],
  ["G3", "PP Homopolymer", "Blue", 5],
  ["G4", "PP Homopolymer", "Green", 6],
  ["G5", "PP Compound", "Black", 10],
  ["G6", "PP Compound", "Grey", 7],
  ["G7", "PP Copolymer", "Clear", 1],
  ["G8", "PP Copolymer", "Dark Grey", 8],
] as const;

const machineDefinitions = [
  ["M-01", "Injection Line 1", 8, "Plant A - Bay 1", ["G1", "G4", "G8"]],
  ["M-02", "Film & Fiber Line", 7, "Plant A - Bay 2", ["G2", "G3"]],
  ["M-03", "Compounding Line", 6, "Plant A - Bay 3", ["G5", "G6", "G8"]],
  ["M-04", "Transparent Products Line", 5, "Plant A - Bay 4", ["G1", "G7"]],
  ["M-05", "Injection Line 2", 8, "Plant A - Bay 5", ["G1", "G4", "G8"]],
  ["M-06", "Film Line 2", 7, "Plant A - Bay 6", ["G2", "G7"]],
  ["M-07", "Fiber Line 2", 7, "Plant A - Bay 7", ["G2", "G3"]],
  ["M-08", "Compounding Line 2", 6, "Plant A - Bay 8", ["G5", "G6", "G8"]],
  ["M-09", "Blow Molding Line 2", 6, "Plant B - Bay 1", ["G1", "G4"]],
  ["M-10", "Clear Product Line 2", 5, "Plant B - Bay 2", ["G2", "G7"]],
  ["M-11", "Automotive Line 2", 6, "Plant B - Bay 3", ["G5", "G8"]],
  ["M-12", "Outdoor Products Line", 6, "Plant B - Bay 4", ["G4", "G6"]],
  ["M-13", "Multi-Purpose Line 1", 7, "Plant B - Bay 5", ["G1", "G2", "G3", "G7"]],
  ["M-14", "Multi-Purpose Line 2", 7, "Plant B - Bay 6", ["G4", "G5", "G6", "G8"]],
] as const;

const rackDefinitions = [
  ["RM-A01", "Raw Material Rack A01", "RAW MATERIAL", "Aisle A"],
  ["RM-A02", "Raw Material Rack A02", "RAW MATERIAL", "Aisle A"],
  ["RM-A03", "Additive Rack A03", "RAW MATERIAL", "Aisle A"],
  ["WIP-B01", "Intermediate Stock Rack B01", "WIP", "Aisle B"],
  ["FG-C01", "Finished Goods Rack C01", "FINISHED GOODS", "Aisle C"],
  ["FG-C02", "Finished Goods Rack C02", "FINISHED GOODS", "Aisle C"],
] as const;

const creditAges = [12, 38, 68, 98, 145, 205] as const;

async function main() {
  for (const [code, productFamily, colorName, colorSequence] of gradeMetadata) {
    await prisma.grade.updateMany({
      where: { code },
      data: { productFamily, colorName, colorSequence },
    });
  }
  const grades = new Map((await prisma.grade.findMany()).map((grade) => [grade.code, grade]));
  for (const [code, name, capacityTonPerDay, location, supportedGrades] of machineDefinitions) {
    const machine = await prisma.machine.upsert({
      where: { code },
      update: { name, capacityTonPerDay, location, productFamily: "PP" },
      create: { code, name, capacityTonPerDay, location, productFamily: "PP" },
    });
    for (const gradeCode of supportedGrades) {
      const grade = grades.get(gradeCode);
      if (!grade) continue;
      await prisma.machineCapability.upsert({
        where: { machineId_gradeId: { machineId: machine.id, gradeId: grade.id } },
        update: {},
        create: { machineId: machine.id, gradeId: grade.id, efficiencyPct: gradeCode === "G5" ? 90 : 96 },
      });
    }
  }
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const allMachines = await prisma.machine.findMany({ orderBy: { code: "asc" } });
  for (const [machineIndex, machine] of allMachines.entries()) {
    for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
      const date = new Date(today);
      date.setUTCDate(date.getUTCDate() - daysAgo);
      const productionOnDay = await prisma.productionEntry.count({
        where: { machineId: machine.id, date },
      });
      const status = machine.status === "MAINTENANCE"
        ? "BREAKDOWN"
        : productionOnDay > 0
          ? "RUNNING"
          : (machineIndex + daysAgo) % 5 === 0
            ? "IDLE"
            : "RUNNING";
      await prisma.machineDailyStatus.upsert({
        where: { machineId_date: { machineId: machine.id, date } },
        update: {},
        create: {
          machineId: machine.id,
          date,
          status,
          notes: status === "BREAKDOWN" ? "Maintenance breakdown recorded" : status === "IDLE" ? "No scheduled production" : "Production running",
        },
      });
    }
  }

  for (const [code, name, zone, aisle] of rackDefinitions) {
    const rack = await prisma.warehouseRack.upsert({
      where: { code },
      update: { name, zone, aisle },
      create: { code, name, zone, aisle },
    });
    for (let levelNo = 1; levelNo <= 3; levelNo++) {
      for (let bayNo = 1; bayNo <= 4; bayNo++) {
        const slotCode = `${code}-B${String(bayNo).padStart(2, "0")}-L${String(levelNo).padStart(2, "0")}`;
        await prisma.rackSlot.upsert({
          where: { code: slotCode },
          update: {},
          create: {
            rackId: rack.id,
            code: slotCode,
            bayNo,
            levelNo,
            maxCapacityKg: zone === "FINISHED GOODS" ? 3000 : zone === "WIP" ? 2000 : 5000,
          },
        });
      }
    }
  }
  const racks = await prisma.warehouseRack.findMany({
    include: { slots: { orderBy: [{ levelNo: "asc" }, { bayNo: "asc" }] } },
  });
  const unassignedLots = await prisma.inventoryLot.findMany({
    where: { rackSlotId: null },
    orderBy: [{ itemType: "asc" }, { itemName: "asc" }],
  });
  const rackCursor = new Map<string, number>();
  for (const lot of unassignedLots) {
    const zone = lot.itemType === "RAW_MATERIAL" ? "RAW MATERIAL" : lot.itemType === "FINISHED_GOODS" ? "FINISHED GOODS" : "WIP";
    const eligibleSlots = racks.filter((rack) => rack.zone === zone).flatMap((rack) => rack.slots);
    if (!eligibleSlots.length) continue;
    const cursor = rackCursor.get(zone) || 0;
    const slot = eligibleSlots[cursor % eligibleSlots.length];
    rackCursor.set(zone, cursor + 1);
    await prisma.inventoryLot.update({
      where: { id: lot.id },
      data: { rackSlotId: slot.id, location: slot.code },
    });
  }

  for (const [index, ageDays] of creditAges.entries()) {
    const dueDate = new Date(today);
    dueDate.setUTCDate(dueDate.getUTCDate() - ageDays);
    const invoiceDate = new Date(dueDate);
    invoiceDate.setUTCDate(invoiceDate.getUTCDate() - 30);
    const amount = 180000 + index * 72500;
    await prisma.customerCredit.upsert({
      where: { invoiceNo: `INV-2026-${String(index + 1).padStart(4, "0")}` },
      update: {},
      create: {
        invoiceNo: `INV-2026-${String(index + 1).padStart(4, "0")}`,
        customerName: ["Apex Packaging", "Nova Auto Parts", "Sunrise Fibres", "Prism Containers", "Orbit Outdoors", "Metro Plastics"][index],
        invoiceDate,
        dueDate,
        amount,
        outstandingAmount: index === 2 ? amount * 0.55 : amount,
        status: index === 2 ? "PARTIALLY_PAID" : "OPEN",
      },
    });
  }
  const [vendor, material] = await Promise.all([
    prisma.vendor.findUnique({ where: { name: "Reliance Industries" } }),
    prisma.material.findUnique({ where: { code: "RM-001" } }),
  ]);
  if (vendor && material) {
    await prisma.procurementMou.upsert({
      where: { number: "MOU-2026-001" },
      update: {},
      create: {
        number: "MOU-2026-001",
        vendorId: vendor.id,
        materialId: material.id,
        annualQuantityKg: 60000,
        ratePerKg: 94,
        startDate: new Date("2026-04-01T00:00:00Z"),
        endDate: new Date("2027-03-31T23:59:59Z"),
        notes: "Annual resin supply agreement with monthly release orders.",
      },
    });
  }
  await prisma.appSetting.upsert({
    where: { key: "productionIngestEndpoint" },
    update: { value: "/api/production-entries/ingest" },
    create: { key: "productionIngestEndpoint", value: "/api/production-entries/ingest" },
  });
  console.log(`Migration complete: ${await prisma.machine.count()} machines and ${await prisma.rackSlot.count()} rack slots configured.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
