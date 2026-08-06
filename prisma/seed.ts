import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const grades = [
  ["G1", "PP General Purpose Injection", "Injection Molding", "General purpose homopolymer for household items, crates, caps", 5, "Standard grade", "PP Homopolymer", "White", 3],
  ["G2", "PP Film Grade", "Film", "Biaxially oriented PP film for packaging and lamination", 4.5, "High clarity", "PP Homopolymer", "Natural", 2],
  ["G3", "PP Fiber / Textile Grade", "Fiber", "Fine denier fiber for non-woven fabrics, geotextiles", 4, "High melt flow", "PP Homopolymer", "Blue", 5],
  ["G4", "PP Blow Molding Grade", "Blow Molding", "High stiffness grade for bottles and containers", 5.5, "Good ESCR", "PP Homopolymer", "Green", 6],
  ["G5", "PP Talc Filled Automotive", "Automotive", "Talc filled compound for automotive interior/exterior parts", 6, "High heat resistance", "PP Compound", "Black", 10],
  ["G6", "PP UV Stabilized Grade", "Outdoor", "UV stabilized grade for outdoor furniture and pipes", 5, "Long outdoor life", "PP Compound", "Grey", 7],
  ["G7", "PP Random Copolymer Transparent", "Packaging", "Random copolymer for transparent containers and medical", 4.5, "Excellent transparency", "PP Copolymer", "Clear", 1],
  ["G8", "PP Impact Copolymer", "Durable Goods", "Impact copolymer for luggage, appliances, industrial parts", 5, "High impact strength", "PP Copolymer", "Dark Grey", 8],
] as const;

const materials = [
  ["RM-001", "Reliance PP Homopolymer", "Resin", "Reliance Industries", "IOCL", 95, 7, "HOMOPOLYMER", "Most common base resin"],
  ["RM-002", "IOCL PP Homopolymer", "Resin", "IOCL", "Reliance Industries", 93.5, 10, "HOMOPOLYMER", "Cost-effective alternate"],
  ["RM-003", "HPCL PP Random Copolymer", "Resin", "HPCL", "Reliance Industries", 102, 12, "RANDOM_COPOLYMER", "For transparent grades"],
  ["RM-004", "Impact Copolymer PP", "Resin", "Reliance Industries", "IOCL", 98, 8, "IMPACT_COPOLYMER", "For impact grades"],
  ["RM-005", "Talc Powder", "Filler", "Golcha Minerals", "20 Microns", 18, 5, null, "For automotive/talc grades"],
  ["RM-006", "Calcium Carbonate", "Filler", "Omya India", "Golcha Minerals", 12, 5, null, "Cost reducer filler"],
  ["RM-007", "UV Stabilizer Masterbatch", "Additive", "Plastiblends", "Astra Polymer", 185, 3, null, "For outdoor grades"],
  ["RM-008", "Antioxidant Masterbatch", "Additive", "Astra Polymer", "Plastiblends", 160, 3, null, "Thermal stability"],
  ["RM-009", "Slip Agent", "Additive", "Fine Organics", "Astra Polymer", 140, 4, null, "For film grades"],
  ["RM-010", "Anti-Block Agent", "Additive", "Fine Organics", "Plastiblends", 135, 4, null, "For film grades"],
  ["RM-011", "Black Masterbatch", "Color", "Plastiblends", "Astra Polymer", 120, 3, null, "For automotive parts"],
  ["RM-012", "White Masterbatch", "Color", "Astra Polymer", "Plastiblends", 115, 3, null, "For general coloring"],
  ["RM-013", "Processing Aid", "Additive", "3M India", "Fine Organics", 210, 5, null, "Improves melt flow"],
  ["RM-014", "Nucleating Agent", "Additive", "Milliken Chemical", "Adeka India", 250, 7, null, "For faster cycle times"],
] as const;

const recipes = [
  { code: "R-G1-001", grade: "G1", name: "G1 Standard Injection Recipe", notes: "General purpose injection", lines: [["RM-001", 960, 96, "Base resin"], ["RM-008", 25, 2.5, "Thermal stability"], ["RM-014", 15, 1.5, "Cycle time improvement"]] },
  { code: "R-G2-001", grade: "G2", name: "G2 Film Grade Recipe", notes: "Film with slip and anti-block", lines: [["RM-001", 940, 94, "Base resin"], ["RM-009", 30, 3, "Slip properties"], ["RM-010", 20, 2, "Anti-block"], ["RM-008", 10, 1, "Stabilizer"]] },
  { code: "R-G3-001", grade: "G3", name: "G3 Fiber/Textile Recipe", notes: "High melt flow fiber", lines: [["RM-002", 965, 96.5, "High MFR base"], ["RM-013", 20, 2, "Melt flow enhancer"], ["RM-008", 15, 1.5, "Stabilizer"]] },
  { code: "R-G4-001", grade: "G4", name: "G4 Blow Molding Recipe", notes: "High stiffness", lines: [["RM-001", 950, 95, "Base resin"], ["RM-008", 30, 3, "Stabilizer"], ["RM-014", 20, 2, "Stiffness"]] },
  { code: "R-G5-001", grade: "G5", name: "G5 Talc Filled Automotive", notes: "20% talc filled", lines: [["RM-004", 740, 74, "Impact base"], ["RM-005", 200, 20, "Talc filler"], ["RM-011", 30, 3, "Color"], ["RM-008", 20, 2, "Stabilizer"], ["RM-013", 10, 1, "Processing aid"]] },
  { code: "R-G6-001", grade: "G6", name: "G6 UV Stabilized Recipe", notes: "Outdoor durable", lines: [["RM-001", 920, 92, "Base resin"], ["RM-007", 40, 4, "UV protection"], ["RM-008", 30, 3, "Thermal stability"], ["RM-013", 10, 1, "Processing aid"]] },
  { code: "R-G7-001", grade: "G7", name: "G7 Transparent Copolymer", notes: "Random copolymer", lines: [["RM-003", 960, 96, "Transparent base"], ["RM-008", 25, 2.5, "Stabilizer"], ["RM-014", 15, 1.5, "Clarity enhancer"]] },
  { code: "R-G8-001", grade: "G8", name: "G8 Impact Copolymer Recipe", notes: "High impact", lines: [["RM-004", 950, 95, "Impact base"], ["RM-008", 35, 3.5, "Stabilizer"], ["RM-013", 15, 1.5, "Processing aid"]] },
] as const;

const salesLines = [
  ["Ramesh Kumar", "G1", 15, "2026-08-10", "North", "Household items"],
  ["Ramesh Kumar", "G2", 10, "2026-08-15", "North", "Packaging film"],
  ["Suresh Patel", "G1", 20, "2026-08-12", "West", "Crates"],
  ["Suresh Patel", "G5", 12, "2026-08-20", "West", "Auto parts"],
  ["Amit Sharma", "G3", 18, "2026-08-18", "South", "Non-woven fabric"],
  ["Amit Sharma", "G6", 8, "2026-08-25", "South", "Outdoor furniture"],
  ["Priya Singh", "G4", 7, "2026-08-22", "East", "Bottles"],
  ["Priya Singh", "G7", 5, "2026-08-28", "East", "Medical containers"],
] as const;

export async function seed(prisma: PrismaClient) {
  await prisma.auditLog.deleteMany();
  await prisma.customerCredit.deleteMany();
  await prisma.outboundEmail.deleteMany();
  await prisma.productionEntry.deleteMany();
  await prisma.machineDailyStatus.deleteMany();
  await prisma.productionPlanLine.deleteMany();
  await prisma.productionPlan.deleteMany();
  await prisma.goodsReceiptLine.deleteMany();
  await prisma.goodsReceiptNote.deleteMany();
  await prisma.purchaseOrderLine.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.procurementMou.deleteMany();
  await prisma.quotation.deleteMany();
  await prisma.rfqVendor.deleteMany();
  await prisma.rfq.deleteMany();
  await prisma.mrpLine.deleteMany();
  await prisma.mrpRun.deleteMany();
  await prisma.inventoryMovement.deleteMany();
  await prisma.inventoryLot.deleteMany();
  await prisma.rackSlot.deleteMany();
  await prisma.warehouseRack.deleteMany();
  await prisma.materialSubstitution.deleteMany();
  await prisma.salesPlanLine.deleteMany();
  await prisma.salesPlan.deleteMany();
  await prisma.machineCapability.deleteMany();
  await prisma.machine.deleteMany();
  await prisma.recipeLine.deleteMany();
  await prisma.recipe.deleteMany();
  await prisma.vendorMaterial.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.material.deleteMany();
  await prisma.grade.deleteMany();
  await prisma.user.deleteMany();
  await prisma.appSetting.deleteMany();

  const passwordHash = await bcrypt.hash("demo123", 10);
  const users = await Promise.all([
    prisma.user.create({ data: { name: "System Administrator", email: "admin@polyflow.local", passwordHash, role: Role.ADMIN } }),
    prisma.user.create({ data: { name: "Ramesh Kumar", email: "sales@polyflow.local", passwordHash, role: Role.SALES } }),
    prisma.user.create({ data: { name: "Planning Manager", email: "planning@polyflow.local", passwordHash, role: Role.PLANNING } }),
    prisma.user.create({ data: { name: "Procurement Manager", email: "procurement@polyflow.local", passwordHash, role: Role.PROCUREMENT } }),
    prisma.user.create({ data: { name: "Production Supervisor", email: "production@polyflow.local", passwordHash, role: Role.PRODUCTION } }),
    prisma.user.create({ data: { name: "Store Keeper", email: "store@polyflow.local", passwordHash, role: Role.STORE } }),
  ]);

  for (const [code, name, category, description, lossNormPct, notes, productFamily, colorName, colorSequence] of grades) {
    await prisma.grade.create({ data: { code, name, category, description, lossNormPct, notes, productFamily, colorName, colorSequence } });
  }

  for (const [code, name, type, primaryVendorName, alternateVendorName, baseRatePerKg, leadTimeDays, substitutionGroup, remarks] of materials) {
    await prisma.material.create({ data: { code, name, type, primaryVendorName, alternateVendorName, baseRatePerKg, leadTimeDays, substitutionGroup, remarks } });
  }

  const gradeMap = new Map((await prisma.grade.findMany()).map((item) => [item.code, item]));
  const materialMap = new Map((await prisma.material.findMany()).map((item) => [item.code, item]));

  for (const recipe of recipes) {
    const created = await prisma.recipe.create({
      data: {
        code: recipe.code,
        gradeId: gradeMap.get(recipe.grade)!.id,
        name: recipe.name,
        version: "v1.0",
        effectiveDate: new Date("2026-01-01T00:00:00"),
        notes: recipe.notes,
      },
    });
    for (const [index, line] of recipe.lines.entries()) {
      await prisma.recipeLine.create({
        data: {
          recipeId: created.id,
          materialId: materialMap.get(line[0] as string)!.id,
          lineNo: index + 1,
          qtyPerTonKg: line[1] as number,
          percentage: line[2] as number,
          notes: line[3] as string,
        },
      });
    }
  }

  const vendorNames = new Set<string>();
  for (const material of materials) {
    vendorNames.add(material[3]);
    vendorNames.add(material[4]);
  }
  for (const [index, name] of [...vendorNames].entries()) {
    await prisma.vendor.create({
      data: {
        name,
        email: `sales${index + 1}@${name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example`,
        phone: `+91 98${String(10000000 + index).slice(-8)}`,
      },
    });
  }
  const vendorMap = new Map((await prisma.vendor.findMany()).map((item) => [item.name, item]));
  for (const material of materials) {
    const mat = materialMap.get(material[0])!;
    for (const vendorName of [material[3], material[4]]) {
      await prisma.vendorMaterial.create({
        data: {
          vendorId: vendorMap.get(vendorName)!.id,
          materialId: mat.id,
          lastRate: mat.baseRatePerKg + (vendorName === material[3] ? 0 : 1.25),
        },
      });
    }
  }
  await prisma.procurementMou.create({
    data: {
      number: "MOU-2026-001",
      vendorId: vendorMap.get("Reliance Industries")!.id,
      materialId: materialMap.get("RM-001")!.id,
      annualQuantityKg: 60000,
      releasedQuantityKg: 0,
      ratePerKg: 94,
      startDate: new Date("2026-04-01T00:00:00"),
      endDate: new Date("2027-03-31T00:00:00"),
      notes: "Annual resin supply agreement with monthly release orders.",
    },
  });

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
  for (const [code, name, capacityTonPerDay, location, supportedGrades] of machineDefinitions) {
    const machine = await prisma.machine.create({ data: { code, name, capacityTonPerDay, location } });
    for (const gradeCode of supportedGrades) {
      await prisma.machineCapability.create({
        data: { machineId: machine.id, gradeId: gradeMap.get(gradeCode)!.id, efficiencyPct: gradeCode === "G5" ? 90 : 96 },
      });
    }
  }

  const statusToday = new Date();
  statusToday.setUTCHours(0, 0, 0, 0);
  const seededMachines = await prisma.machine.findMany({ orderBy: { code: "asc" } });
  for (const [machineIndex, machine] of seededMachines.entries()) {
    for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
      const date = new Date(statusToday);
      date.setUTCDate(date.getUTCDate() - daysAgo);
      const status = machineIndex === 2 && daysAgo === 2
        ? "BREAKDOWN"
        : (machineIndex + daysAgo) % 5 === 0
          ? "IDLE"
          : "RUNNING";
      await prisma.machineDailyStatus.create({
        data: {
          machineId: machine.id,
          date,
          status,
          notes: status === "BREAKDOWN" ? "Maintenance breakdown recorded" : status === "IDLE" ? "No scheduled production" : "Production running",
        },
      });
    }
  }

  const rackDefinitions = [
    ["RM-A01", "Raw Material Rack A01", "RAW MATERIAL", "Aisle A"],
    ["RM-A02", "Raw Material Rack A02", "RAW MATERIAL", "Aisle A"],
    ["RM-A03", "Additive Rack A03", "RAW MATERIAL", "Aisle A"],
    ["WIP-B01", "Intermediate Stock Rack B01", "WIP", "Aisle B"],
    ["FG-C01", "Finished Goods Rack C01", "FINISHED GOODS", "Aisle C"],
    ["FG-C02", "Finished Goods Rack C02", "FINISHED GOODS", "Aisle C"],
  ] as const;
  for (const [code, name, zone, aisle] of rackDefinitions) {
    const rack = await prisma.warehouseRack.create({ data: { code, name, zone, aisle } });
    for (let levelNo = 1; levelNo <= 3; levelNo++) {
      for (let bayNo = 1; bayNo <= 4; bayNo++) {
        await prisma.rackSlot.create({
          data: {
            rackId: rack.id,
            code: `${code}-B${String(bayNo).padStart(2, "0")}-L${String(levelNo).padStart(2, "0")}`,
            bayNo,
            levelNo,
            maxCapacityKg: zone === "FINISHED GOODS" ? 3000 : zone === "WIP" ? 2000 : 5000,
          },
        });
      }
    }
  }

  const inventory = [
    ["RAW_MATERIAL", "RM-001", null, "Reliance PP Homopolymer", "Raw Material Store", 12000, "RM001-JUL26", "12 tons available", 15],
    ["RAW_MATERIAL", "RM-002", null, "IOCL PP Homopolymer", "Raw Material Store", 8000, "RM002-JUL26", "8 tons available", 40],
    ["RAW_MATERIAL", "RM-003", null, "HPCL PP Random Copolymer", "Raw Material Store", 3000, "RM003-JUL26", "3 tons available", 70],
    ["RAW_MATERIAL", "RM-004", null, "Impact Copolymer PP", "Raw Material Store", 5000, "RM004-JUL26", "5 tons available", 105],
    ["RAW_MATERIAL", "RM-005", null, "Talc Powder", "Raw Material Store", 2500, "RM005-JUL26", "2.5 tons available", 150],
    ["RAW_MATERIAL", "RM-007", null, "UV Stabilizer Masterbatch", "Raw Material Store", 500, "RM007-JUL26", "0.5 tons available", 210],
    ["RAW_MATERIAL", "RM-008", null, "Antioxidant Masterbatch", "Raw Material Store", 800, "RM008-JUL26", "0.8 tons available", 8],
    ["WIP", null, "G5", "PP Automotive Intermediate", "WIP Store", 1200, "WIP-G5-001", "Awaiting final packing", 110],
    ["FINISHED_GOODS", null, "G1", "PP General Purpose Injection", "FG Store", 5000, "FG-G1-JUL26", "5 tons FG", 45],
    ["FINISHED_GOODS", null, "G2", "PP Film Grade", "FG Store", 2000, "FG-G2-JUL26", "2 tons FG", 195],
  ] as const;
  for (const [itemType, materialCode, gradeCode, itemName, location, quantityKg, batchLot, notes, ageDays] of inventory) {
    const receivedAt = new Date(statusToday);
    receivedAt.setUTCDate(receivedAt.getUTCDate() - ageDays);
    await prisma.inventoryLot.create({
      data: {
        itemType: itemType as "RAW_MATERIAL" | "FINISHED_GOODS" | "WIP",
        materialId: materialCode ? materialMap.get(materialCode)!.id : undefined,
        gradeCode: gradeCode || undefined,
        itemName,
        location,
        quantityKg,
        batchLot,
        receivedAt,
        notes,
      },
    });
  }

  const racks = await prisma.warehouseRack.findMany({ include: { slots: { orderBy: [{ levelNo: "asc" }, { bayNo: "asc" }] } } });
  const lotsForRacks = await prisma.inventoryLot.findMany({ orderBy: [{ itemType: "asc" }, { itemName: "asc" }] });
  const rackCursor = new Map<string, number>();
  for (const lot of lotsForRacks) {
    const zone = lot.itemType === "RAW_MATERIAL" ? "RAW MATERIAL" : lot.itemType === "FINISHED_GOODS" ? "FINISHED GOODS" : "WIP";
    const eligibleSlots = racks.filter((rack) => rack.zone === zone).flatMap((rack) => rack.slots);
    const cursor = rackCursor.get(zone) || 0;
    const slot = eligibleSlots[cursor % eligibleSlots.length];
    rackCursor.set(zone, cursor + 1);
    await prisma.inventoryLot.update({
      where: { id: lot.id },
      data: { rackSlotId: slot.id, location: slot.code },
    });
  }

  const salesPlan = await prisma.salesPlan.create({
    data: {
      month: "2026-08",
      name: "August 2026 Master Sales Plan",
      status: "FROZEN",
      frozenAt: new Date("2026-07-25T12:00:00"),
      createdById: users[1].id,
    },
  });
  for (const [index, [salesperson, gradeCode, quantityTon, deliveryDate, customerRegion, notes]] of salesLines.entries()) {
    await prisma.salesPlanLine.create({
      data: {
        salesPlanId: salesPlan.id,
        salesperson,
        gradeId: gradeMap.get(gradeCode)!.id,
        quantityTon,
        actualTon: index < 5 ? Number((quantityTon * (0.18 + index * 0.04)).toFixed(2)) : 0,
        deliveryDate: new Date(`${deliveryDate}T00:00:00`),
        customerRegion,
        notes,
      },
    });
  }

  const approvedPlan = await prisma.productionPlan.create({
    data: {
      salesPlanId: salesPlan.id,
      name: "August 2026 Approved Production Plan",
      status: "APPROVED",
      approvedAt: new Date(),
      notes: "Seeded monthly target for dashboard comparison.",
    },
  });
  const capabilityRows = await prisma.machineCapability.findMany({ include: { machine: true } });
  for (const [index, line] of (await prisma.salesPlanLine.findMany({ where: { salesPlanId: salesPlan.id }, orderBy: { deliveryDate: "asc" } })).entries()) {
    const capability = capabilityRows.find((item) => item.gradeId === line.gradeId)!;
    const planDate = new Date(`2026-08-${String(1 + index * 2).padStart(2, "0")}T00:00:00Z`);
    await prisma.productionPlanLine.create({
      data: {
        productionPlanId: approvedPlan.id,
        date: planDate,
        machineId: capability.machineId,
        gradeId: line.gradeId,
        plannedQtyTon: line.quantityTon,
        expectedInputKg: line.quantityTon * 1050,
        sequenceNo: index + 1,
      },
    });
  }

  const creditAges = [12, 38, 68, 98, 145, 205];
  for (const [index, ageDays] of creditAges.entries()) {
    const dueDate = new Date(statusToday);
    dueDate.setUTCDate(dueDate.getUTCDate() - ageDays);
    const invoiceDate = new Date(dueDate);
    invoiceDate.setUTCDate(invoiceDate.getUTCDate() - 30);
    const amount = 180000 + index * 72500;
    await prisma.customerCredit.create({
      data: {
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

  const rfqMaterial = materialMap.get("RM-001")!;
  const rfq = await prisma.rfq.create({
    data: {
      number: "RFQ-2026-0001",
      materialId: rfqMaterial.id,
      quantityKg: 18000,
      requiredBy: new Date("2026-08-03T00:00:00"),
      status: "QUOTATIONS_RECEIVED",
      notes: "Demo resin RFQ generated from expected August shortage.",
    },
  });
  const reliance = vendorMap.get("Reliance Industries")!;
  const iocl = vendorMap.get("IOCL")!;
  await prisma.rfqVendor.createMany({ data: [{ rfqId: rfq.id, vendorId: reliance.id, sentAt: new Date() }, { rfqId: rfq.id, vendorId: iocl.id, sentAt: new Date() }] });
  await prisma.quotation.createMany({
    data: [
      { rfqId: rfq.id, vendorId: reliance.id, materialId: rfqMaterial.id, ratePerKg: 95, availableKg: 18000, leadTimeDays: 7, validityDate: new Date("2026-08-02T00:00:00") },
      { rfqId: rfq.id, vendorId: iocl.id, materialId: rfqMaterial.id, ratePerKg: 94.2, availableKg: 12000, leadTimeDays: 9, validityDate: new Date("2026-08-02T00:00:00") },
    ],
  });

  const machines = await prisma.machine.findMany();
  await prisma.productionEntry.create({
    data: {
      date: new Date("2026-07-23T00:00:00"),
      shift: "A",
      machineId: machines[0].id,
      gradeId: gradeMap.get("G1")!.id,
      inputKg: 2500,
      outputKg: 2380,
      bagCount: 95,
      bagWeightKg: 25,
      lossKg: 120,
      lossPct: 4.8,
      abnormalLoss: false,
      supervisor: "Vikram Singh",
      notes: "Normal run",
    },
  });
  await prisma.productionEntry.create({
    data: {
      date: new Date("2026-07-23T00:00:00"),
      shift: "B",
      machineId: machines[2].id,
      gradeId: gradeMap.get("G5")!.id,
      inputKg: 1800,
      outputKg: 1645,
      bagCount: 65,
      bagWeightKg: 25,
      lossKg: 155,
      lossPct: 8.61,
      abnormalLoss: true,
      supervisor: "Vikram Singh",
      notes: "Start-up purge exceeded normal loss norm",
    },
  });

  await prisma.appSetting.createMany({
    data: [
      { key: "planningMeetingDay", value: "25" },
      { key: "defaultBagWeightKg", value: "25" },
      { key: "companyName", value: "Demo Polypropylene Manufacturing Company" },
      { key: "defaultLanguage", value: "en" },
    ],
  });

}

if (process.env.NODE_ENV !== "production") {
  const prisma = new PrismaClient();
  seed(prisma)
    .then(() => console.log("Seed complete. Login: admin@polyflow.local / demo123"))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
