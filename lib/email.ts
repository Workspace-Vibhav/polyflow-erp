import { prisma } from "@/lib/db";

type PurchaseOrderEmail = {
  id: string;
  number: string;
  expectedDate: Date;
  totalAmount: number;
  vendor: { name: string; email: string | null };
  lines: Array<{
    quantityKg: number;
    ratePerKg: number;
    material: { code: string; name: string };
  }>;
};

export async function deliverOutboundEmail(emailId: string) {
  const email = await prisma.outboundEmail.findUnique({ where: { id: emailId } });
  if (!email) throw new Error("Email not found");
  if (!email.to || email.to === "vendor-email-missing") {
    throw new Error("Vendor email is not configured");
  }

  const webhookUrl = process.env.EMAIL_WEBHOOK_URL;
  if (!webhookUrl) throw new Error("EMAIL_WEBHOOK_URL is not configured");

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.EMAIL_WEBHOOK_TOKEN
          ? { authorization: `Bearer ${process.env.EMAIL_WEBHOOK_TOKEN}` }
          : {}),
      },
      body: JSON.stringify({ to: email.to, subject: email.subject, text: email.body }),
    });
    if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
    const result = (await response.json().catch(() => ({}))) as { id?: string };
    const sent = await prisma.outboundEmail.update({
      where: { id: email.id },
      data: {
        status: "SENT",
        sentAt: new Date(),
        providerMessageId: result.id,
        error: null,
      },
    });
    if (email.entityType === "PurchaseOrder" && email.entityId) {
      await prisma.purchaseOrder.update({
        where: { id: email.entityId },
        data: { emailStatus: "SENT" },
      });
    }
    return sent;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email delivery failed";
    const failed = await prisma.outboundEmail.update({
      where: { id: email.id },
      data: { status: "FAILED", error: message },
    });
    if (email.entityType === "PurchaseOrder" && email.entityId) {
      await prisma.purchaseOrder.update({
        where: { id: email.entityId },
        data: { emailStatus: "FAILED" },
      });
    }
    return failed;
  }
}

export async function sendPurchaseOrderEmail(purchaseOrder: PurchaseOrderEmail) {
  const recipient = purchaseOrder.vendor.email;
  const subject = `Purchase Order ${purchaseOrder.number}`;
  const lineText = purchaseOrder.lines
    .map((line) => `${line.material.code} ${line.material.name}: ${line.quantityKg} kg @ INR ${line.ratePerKg}/kg`)
    .join("\n");
  const body = [
    `Dear ${purchaseOrder.vendor.name},`,
    "",
    `Please find purchase order ${purchaseOrder.number}.`,
    lineText,
    `Expected delivery: ${purchaseOrder.expectedDate.toISOString().slice(0, 10)}`,
    `Total value: INR ${purchaseOrder.totalAmount.toFixed(2)}`,
    "",
    "Regards,",
    "PolyFlow ERP",
  ].join("\n");

  const email = await prisma.outboundEmail.create({
    data: {
      to: recipient || "vendor-email-missing",
      subject,
      body,
      status: recipient ? "QUEUED" : "FAILED",
      error: recipient ? undefined : "Vendor email is not configured",
      entityType: "PurchaseOrder",
      entityId: purchaseOrder.id,
    },
  });

  const webhookUrl = process.env.EMAIL_WEBHOOK_URL;
  if (!recipient || !webhookUrl) return email;
  return deliverOutboundEmail(email.id);
}
