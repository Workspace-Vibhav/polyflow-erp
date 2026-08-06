-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Grade" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'Ton',
    "lossNormPct" REAL NOT NULL DEFAULT 5,
    "productFamily" TEXT NOT NULL DEFAULT 'PP',
    "colorName" TEXT NOT NULL DEFAULT 'Natural',
    "colorSequence" INTEGER NOT NULL DEFAULT 10,
    "sellingPricePerKg" REAL NOT NULL DEFAULT 120,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "Material" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "primaryVendorName" TEXT,
    "alternateVendorName" TEXT,
    "baseRatePerKg" REAL NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'kg',
    "leadTimeDays" INTEGER NOT NULL DEFAULT 7,
    "substitutionGroup" TEXT,
    "remarks" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "Recipe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "effectiveDate" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "notes" TEXT,
    CONSTRAINT "Recipe_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RecipeLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "recipeId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "lineNo" INTEGER NOT NULL,
    "qtyPerTonKg" REAL NOT NULL,
    "percentage" REAL NOT NULL,
    "notes" TEXT,
    CONSTRAINT "RecipeLine_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RecipeLine_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalesPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "month" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "frozenAt" DATETIME,
    CONSTRAINT "SalesPlan_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SalesPlanLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "salesPlanId" TEXT NOT NULL,
    "salesperson" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "quantityTon" REAL NOT NULL,
    "deliveryDate" DATETIME NOT NULL,
    "customerRegion" TEXT,
    "customerName" TEXT,
    "notes" TEXT,
    "actualTon" REAL NOT NULL DEFAULT 0,
    CONSTRAINT "SalesPlanLine_salesPlanId_fkey" FOREIGN KEY ("salesPlanId") REFERENCES "SalesPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SalesPlanLine_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Machine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "capacityTonPerDay" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "location" TEXT,
    "changeoverHours" REAL NOT NULL DEFAULT 2,
    "productFamily" TEXT NOT NULL DEFAULT 'PP',
    "operatorCount" INTEGER NOT NULL DEFAULT 4,
    "packagingStaffCount" INTEGER NOT NULL DEFAULT 1,
    "powerKw" REAL NOT NULL DEFAULT 110,
    "manpowerCostPerShift" REAL NOT NULL DEFAULT 5500
);

-- CreateTable
CREATE TABLE "MachineCapability" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "machineId" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "efficiencyPct" REAL NOT NULL DEFAULT 100,
    CONSTRAINT "MachineCapability_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "Machine" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MachineCapability_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Vendor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "approved" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "VendorMaterial" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vendorId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "approved" BOOLEAN NOT NULL DEFAULT true,
    "lastRate" REAL,
    CONSTRAINT "VendorMaterial_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "VendorMaterial_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InventoryLot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "itemType" TEXT NOT NULL,
    "materialId" TEXT,
    "rackSlotId" TEXT,
    "gradeCode" TEXT,
    "itemName" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "quantityKg" REAL NOT NULL,
    "batchLot" TEXT NOT NULL,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "notes" TEXT,
    CONSTRAINT "InventoryLot_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "InventoryLot_rackSlotId_fkey" FOREIGN KEY ("rackSlotId") REFERENCES "RackSlot" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WarehouseRack" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "aisle" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RackSlot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rackId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "bayNo" INTEGER NOT NULL,
    "levelNo" INTEGER NOT NULL,
    "maxCapacityKg" REAL NOT NULL DEFAULT 1000,
    CONSTRAINT "RackSlot_rackId_fkey" FOREIGN KEY ("rackId") REFERENCES "WarehouseRack" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InventoryMovement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "inventoryLotId" TEXT NOT NULL,
    "movementType" TEXT NOT NULL,
    "quantityKg" REAL NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "reason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InventoryMovement_inventoryLotId_fkey" FOREIGN KEY ("inventoryLotId") REFERENCES "InventoryLot" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MrpRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "salesPlanId" TEXT NOT NULL,
    "runAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "totalGrossKg" REAL NOT NULL,
    "totalNetKg" REAL NOT NULL,
    CONSTRAINT "MrpRun_salesPlanId_fkey" FOREIGN KEY ("salesPlanId") REFERENCES "SalesPlan" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MrpLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mrpRunId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "grossRequiredKg" REAL NOT NULL,
    "inventoryKg" REAL NOT NULL,
    "netRequiredKg" REAL NOT NULL,
    "estimatedCost" REAL NOT NULL,
    "detailsJson" TEXT NOT NULL,
    CONSTRAINT "MrpLine_mrpRunId_fkey" FOREIGN KEY ("mrpRunId") REFERENCES "MrpRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MrpLine_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Rfq" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "number" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "quantityKg" REAL NOT NULL,
    "requiredBy" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    CONSTRAINT "Rfq_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RfqVendor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rfqId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "sentAt" DATETIME,
    CONSTRAINT "RfqVendor_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "Rfq" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RfqVendor_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Quotation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rfqId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "ratePerKg" REAL NOT NULL,
    "availableKg" REAL NOT NULL,
    "leadTimeDays" INTEGER NOT NULL,
    "validityDate" DATETIME NOT NULL,
    "selected" BOOLEAN NOT NULL DEFAULT false,
    "remarks" TEXT,
    CONSTRAINT "Quotation_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "Rfq" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Quotation_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quotation_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PurchaseOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "number" TEXT NOT NULL,
    "rfqId" TEXT,
    "vendorId" TEXT NOT NULL,
    "orderDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedDate" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "totalAmount" REAL NOT NULL,
    "procurementMode" TEXT NOT NULL DEFAULT 'AD_HOC',
    "mouId" TEXT,
    "emailStatus" TEXT NOT NULL DEFAULT 'QUEUED',
    "notes" TEXT,
    CONSTRAINT "PurchaseOrder_rfqId_fkey" FOREIGN KEY ("rfqId") REFERENCES "Rfq" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PurchaseOrder_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PurchaseOrder_mouId_fkey" FOREIGN KEY ("mouId") REFERENCES "ProcurementMou" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PurchaseOrderLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "purchaseOrderId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "quantityKg" REAL NOT NULL,
    "ratePerKg" REAL NOT NULL,
    "receivedKg" REAL NOT NULL DEFAULT 0,
    CONSTRAINT "PurchaseOrderLine_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PurchaseOrderLine_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductionPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "salesPlanId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'GENERATED',
    "generatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" DATETIME,
    "notes" TEXT,
    CONSTRAINT "ProductionPlan_salesPlanId_fkey" FOREIGN KEY ("salesPlanId") REFERENCES "SalesPlan" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductionPlanLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productionPlanId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "machineId" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "plannedQtyTon" REAL NOT NULL,
    "expectedInputKg" REAL NOT NULL,
    "sequenceNo" INTEGER NOT NULL,
    "riskReason" TEXT,
    CONSTRAINT "ProductionPlanLine_productionPlanId_fkey" FOREIGN KEY ("productionPlanId") REFERENCES "ProductionPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductionPlanLine_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "Machine" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProductionPlanLine_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductionEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" DATETIME NOT NULL,
    "shift" TEXT NOT NULL,
    "machineId" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "inputKg" REAL NOT NULL,
    "outputKg" REAL NOT NULL,
    "bagCount" INTEGER NOT NULL,
    "bagWeightKg" REAL NOT NULL DEFAULT 25,
    "lossKg" REAL NOT NULL,
    "lossPct" REAL NOT NULL,
    "abnormalLoss" BOOLEAN NOT NULL DEFAULT false,
    "supervisor" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "externalRef" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductionEntry_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "Machine" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProductionEntry_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MachineDailyStatus" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "machineId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "status" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MachineDailyStatus_machineId_fkey" FOREIGN KEY ("machineId") REFERENCES "Machine" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomerCredit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "invoiceNo" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "invoiceDate" DATETIME NOT NULL,
    "dueDate" DATETIME NOT NULL,
    "amount" REAL NOT NULL,
    "outstandingAmount" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "MaterialSubstitution" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "salesPlanId" TEXT NOT NULL,
    "originalMaterialId" TEXT NOT NULL,
    "alternativeMaterialId" TEXT NOT NULL,
    "allocationPct" REAL NOT NULL DEFAULT 100,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MaterialSubstitution_salesPlanId_fkey" FOREIGN KEY ("salesPlanId") REFERENCES "SalesPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MaterialSubstitution_originalMaterialId_fkey" FOREIGN KEY ("originalMaterialId") REFERENCES "Material" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MaterialSubstitution_alternativeMaterialId_fkey" FOREIGN KEY ("alternativeMaterialId") REFERENCES "Material" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MaterialSubstitution_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProcurementMou" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "number" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "annualQuantityKg" REAL NOT NULL,
    "releasedQuantityKg" REAL NOT NULL DEFAULT 0,
    "ratePerKg" REAL NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProcurementMou_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProcurementMou_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GoodsReceiptNote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "number" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "gateEntryAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vehicleNumber" TEXT,
    "invoiceNumber" TEXT,
    "receivedBy" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'POSTED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GoodsReceiptNote_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GoodsReceiptNote_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GoodsReceiptLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "goodsReceiptNoteId" TEXT NOT NULL,
    "purchaseOrderLineId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "inventoryLotId" TEXT NOT NULL,
    "quantityKg" REAL NOT NULL,
    "batchLot" TEXT NOT NULL,
    CONSTRAINT "GoodsReceiptLine_goodsReceiptNoteId_fkey" FOREIGN KEY ("goodsReceiptNoteId") REFERENCES "GoodsReceiptNote" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GoodsReceiptLine_purchaseOrderLineId_fkey" FOREIGN KEY ("purchaseOrderLineId") REFERENCES "PurchaseOrderLine" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GoodsReceiptLine_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GoodsReceiptLine_inventoryLotId_fkey" FOREIGN KEY ("inventoryLotId") REFERENCES "InventoryLot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OutboundEmail" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "providerMessageId" TEXT,
    "error" TEXT,
    "entityType" TEXT,
    "entityId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" DATETIME
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "summary" TEXT NOT NULL,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Grade_code_key" ON "Grade"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Material_code_key" ON "Material"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Recipe_code_key" ON "Recipe"("code");

-- CreateIndex
CREATE UNIQUE INDEX "RecipeLine_recipeId_lineNo_key" ON "RecipeLine"("recipeId", "lineNo");

-- CreateIndex
CREATE INDEX "SalesPlan_month_status_idx" ON "SalesPlan"("month", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Machine_code_key" ON "Machine"("code");

-- CreateIndex
CREATE UNIQUE INDEX "MachineCapability_machineId_gradeId_key" ON "MachineCapability"("machineId", "gradeId");

-- CreateIndex
CREATE UNIQUE INDEX "Vendor_name_key" ON "Vendor"("name");

-- CreateIndex
CREATE UNIQUE INDEX "VendorMaterial_vendorId_materialId_key" ON "VendorMaterial"("vendorId", "materialId");

-- CreateIndex
CREATE INDEX "InventoryLot_itemType_gradeCode_idx" ON "InventoryLot"("itemType", "gradeCode");

-- CreateIndex
CREATE INDEX "InventoryLot_materialId_idx" ON "InventoryLot"("materialId");

-- CreateIndex
CREATE INDEX "InventoryLot_rackSlotId_idx" ON "InventoryLot"("rackSlotId");

-- CreateIndex
CREATE UNIQUE INDEX "WarehouseRack_code_key" ON "WarehouseRack"("code");

-- CreateIndex
CREATE UNIQUE INDEX "RackSlot_code_key" ON "RackSlot"("code");

-- CreateIndex
CREATE INDEX "RackSlot_rackId_levelNo_bayNo_idx" ON "RackSlot"("rackId", "levelNo", "bayNo");

-- CreateIndex
CREATE UNIQUE INDEX "RackSlot_rackId_bayNo_levelNo_key" ON "RackSlot"("rackId", "bayNo", "levelNo");

-- CreateIndex
CREATE UNIQUE INDEX "MrpLine_mrpRunId_materialId_key" ON "MrpLine"("mrpRunId", "materialId");

-- CreateIndex
CREATE UNIQUE INDEX "Rfq_number_key" ON "Rfq"("number");

-- CreateIndex
CREATE UNIQUE INDEX "RfqVendor_rfqId_vendorId_key" ON "RfqVendor"("rfqId", "vendorId");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrder_number_key" ON "PurchaseOrder"("number");

-- CreateIndex
CREATE INDEX "ProductionPlanLine_date_machineId_idx" ON "ProductionPlanLine"("date", "machineId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionEntry_externalRef_key" ON "ProductionEntry"("externalRef");

-- CreateIndex
CREATE INDEX "MachineDailyStatus_date_status_idx" ON "MachineDailyStatus"("date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "MachineDailyStatus_machineId_date_key" ON "MachineDailyStatus"("machineId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerCredit_invoiceNo_key" ON "CustomerCredit"("invoiceNo");

-- CreateIndex
CREATE INDEX "CustomerCredit_status_dueDate_idx" ON "CustomerCredit"("status", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialSubstitution_salesPlanId_originalMaterialId_key" ON "MaterialSubstitution"("salesPlanId", "originalMaterialId");

-- CreateIndex
CREATE UNIQUE INDEX "ProcurementMou_number_key" ON "ProcurementMou"("number");

-- CreateIndex
CREATE INDEX "ProcurementMou_status_endDate_idx" ON "ProcurementMou"("status", "endDate");

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceiptNote_number_key" ON "GoodsReceiptNote"("number");

-- CreateIndex
CREATE INDEX "OutboundEmail_status_createdAt_idx" ON "OutboundEmail"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AppSetting_key_key" ON "AppSetting"("key");

