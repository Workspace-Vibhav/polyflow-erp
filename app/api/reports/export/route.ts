import { NextResponse } from "next/server";
import { strToU8, zipSync } from "fflate";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

type Row = Record<string, string | number | boolean | null | undefined>;
const allowedTypes = ["sales", "mrp", "procurement", "inventory", "production"] as const;
type ReportType = typeof allowedTypes[number];

async function reportRows(type: ReportType): Promise<Row[]> {
  if (type === "sales") {
    const plans = await prisma.salesPlan.findMany({ include: { lines: { include: { grade: true } } }, orderBy: { createdAt: "desc" } });
    return plans.flatMap((plan) => plan.lines.map((line) => ({
      Plan: plan.name, Month: plan.month, Status: plan.status, Salesperson: line.salesperson,
      Grade: line.grade.code, "Target Ton": line.quantityTon, "Actual Ton": line.actualTon,
      Delivery: line.deliveryDate.toISOString().slice(0, 10), Customer: line.customerName, Region: line.customerRegion,
    })));
  }
  if (type === "mrp") {
    const run = await prisma.mrpRun.findFirst({ orderBy: { runAt: "desc" }, include: { salesPlan: true, lines: { include: { material: true } } } });
    return (run?.lines || []).map((line) => ({
      Plan: run?.salesPlan.name, "Run At": run?.runAt.toISOString(), Material: line.material.code,
      Name: line.material.name, "Gross Kg": line.grossRequiredKg, "Inventory Kg": line.inventoryKg,
      "Net Purchase Kg": line.netRequiredKg, "Estimated Cost": line.estimatedCost,
    }));
  }
  if (type === "procurement") {
    const orders = await prisma.purchaseOrder.findMany({ include: { vendor: true, lines: { include: { material: true } }, mou: true }, orderBy: { orderDate: "desc" } });
    return orders.flatMap((order) => order.lines.map((line) => ({
      PO: order.number, Supplier: order.vendor.name, Mode: order.procurementMode, MOU: order.mou?.number,
      Status: order.status, Material: line.material.code, "Ordered Kg": line.quantityKg, "Received Kg": line.receivedKg,
      "Rate Per Kg": line.ratePerKg, "Total Amount": line.quantityKg * line.ratePerKg,
      "Expected Date": order.expectedDate.toISOString().slice(0, 10),
    })));
  }
  if (type === "inventory") {
    const lots = await prisma.inventoryLot.findMany({ include: { material: true }, orderBy: { receivedAt: "desc" } });
    return lots.map((lot) => ({
      Type: lot.itemType, Item: lot.material?.code || lot.gradeCode, Name: lot.itemName, Location: lot.location,
      "Quantity Kg": lot.quantityKg, Lot: lot.batchLot, "Received At": lot.receivedAt.toISOString(),
    }));
  }
  const entries = await prisma.productionEntry.findMany({ include: { machine: true, grade: true }, orderBy: { createdAt: "desc" } });
  return entries.map((entry) => ({
    Date: entry.date.toISOString().slice(0, 10), Shift: entry.shift, Machine: entry.machine.code,
    Grade: entry.grade.code, "Input Kg": entry.inputKg, "Output Kg": entry.outputKg,
    "Loss Kg": entry.lossKg, "Loss %": entry.lossPct, "Abnormal Loss": entry.abnormalLoss,
    Bags: entry.bagCount, Source: entry.source, Supervisor: entry.supervisor,
  }));
}

function safeFile(value: string) {
  return value.replace(/[^a-z0-9_-]+/gi, "-").toLowerCase();
}

function xmlEscape(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function excelColumn(index: number) {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function createXlsx(rows: Row[]) {
  const exportRows = rows.length ? rows : [{ Message: "No records" }];
  const headers = Object.keys(exportRows[0]);
  const allRows = [headers, ...exportRows.map((row) => headers.map((header) => row[header] ?? ""))];
  const sheetRows = allRows.map((row, rowIndex) => {
    const cells = row.map((value, columnIndex) => {
      const ref = `${excelColumn(columnIndex)}${rowIndex + 1}`;
      if (typeof value === "number" && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t>${xmlEscape(value)}</t></is></c>`;
    }).join("");
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join("");
  const lastColumn = excelColumn(Math.max(0, headers.length - 1));
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    "_rels/.rels": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
    "xl/workbook.xml": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    "xl/_rels/workbook.xml.rels": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    "xl/worksheets/sheet1.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${lastColumn}${allRows.length}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><autoFilter ref="A1:${lastColumn}${allRows.length}"/><sheetData>${sheetRows}</sheetData></worksheet>`),
  };
  return zipSync(files, { level: 6 });
}

async function createPdf(title: string, rows: Row[]) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageSize: [number, number] = [842, 595];
  let page = pdf.addPage(pageSize);
  let y = 560;
  const drawHeader = () => {
    page.drawText(title, { x: 32, y, size: 16, font: bold, color: rgb(0.08, 0.18, 0.35) });
    y -= 24;
  };
  drawHeader();
  const headers = Object.keys(rows[0] || { Message: "No records" }).slice(0, 8);
  const widths = headers.map(() => 96);
  const drawRow = (values: string[], header = false) => {
    if (y < 38) {
      page = pdf.addPage(pageSize);
      y = 560;
      drawHeader();
    }
    let x = 32;
    for (let index = 0; index < values.length; index++) {
      const value = values[index].slice(0, 16);
      page.drawText(value, { x, y, size: header ? 7.5 : 7, font: header ? bold : font, color: header ? rgb(0.1, 0.2, 0.35) : rgb(0.2, 0.24, 0.3) });
      x += widths[index];
    }
    y -= 15;
  };
  drawRow(headers, true);
  for (const row of rows) drawRow(headers.map((header) => String(row[header] ?? "")));
  return pdf.save();
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const format = url.searchParams.get("format") || "xlsx";
  if (!allowedTypes.includes(type as ReportType) || !["xlsx", "pdf"].includes(format)) {
    return NextResponse.json({ error: "Unsupported report request." }, { status: 400 });
  }
  const rows = await reportRows(type as ReportType);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = safeFile(`${type}-${stamp}`);
  if (format === "pdf") {
    const bytes = await createPdf(`${type?.toUpperCase()} REPORT`, rows);
    return new NextResponse(Buffer.from(bytes), {
      headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${filename}.pdf"` },
    });
  }
  const buffer = createXlsx(rows);
  return new NextResponse(Buffer.from(buffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${filename}.xlsx"`,
    },
  });
}
