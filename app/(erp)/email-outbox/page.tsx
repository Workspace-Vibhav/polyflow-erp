"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { StatusPill } from "@/components/status-pill";
import { RefreshCw, Send } from "@/components/icons";

type OutboundEmail = {
  id: string;
  to: string;
  subject: string;
  body: string;
  status: string;
  providerMessageId?: string | null;
  error?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  createdAt: string;
  sentAt?: string | null;
};

export default function EmailOutboxPage() {
  const [emails, setEmails] = useState<OutboundEmail[]>([]);
  const [configured, setConfigured] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function load(clearError = true) {
    if (clearError) setError("");
    const response = await fetch("/api/email-outbox", { cache: "no-store" });
    const data = await response.json() as any;
    if (!response.ok) {
      setError(data.error || "Outbox could not be loaded.");
      return;
    }
    setEmails(data.emails || []);
    setConfigured(Boolean(data.configured));
  }

  useEffect(() => {
    load();
  }, []);

  async function retry(emailId: string) {
    setBusy(emailId);
    setError("");
    const response = await fetch("/api/email-outbox", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailId }),
    });
    const data = await response.json() as any;
    const deliveryError = response.ok ? "" : data.error || "Email delivery failed.";
    await load(false);
    if (deliveryError) setError(deliveryError);
    setBusy("");
  }

  return (
    <>
      <PageHeader
        title="Email Outbox"
        description="Track purchase-order emails queued for vendors, inspect delivery failures, and retry provider delivery."
        actions={
          <button className="btn-secondary" onClick={() => void load()}>
            <RefreshCw size={15} className="mr-2 inline" />
            Refresh
          </button>
        }
      />
      {!configured && (
        <div className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          Email provider delivery is not configured. Messages remain queued until
          <code className="mx-1 rounded bg-amber-100 px-1.5 py-0.5">
            EMAIL_WEBHOOK_URL
          </code>
          is set; PO creation still succeeds and is recorded here.
        </div>
      )}
      <div
        className={error ? "mb-4 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700" : "sr-only"}
        role="alert"
        aria-live="assertive"
      >
        {error}
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-bold">Outbound messages</h2>
          <p className="text-xs text-slate-500">
            Latest 250 generated procurement emails.
          </p>
        </div>
        <div className="table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>Created</th>
                <th>Recipient</th>
                <th>Subject</th>
                <th>Related record</th>
                <th>Status</th>
                <th>Details</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {emails.map((email) => (
                <tr key={email.id}>
                  <td>
                    {new Date(email.createdAt).toLocaleString()}
                    {email.sentAt && (
                      <div className="text-xs text-slate-500">
                        Sent {new Date(email.sentAt).toLocaleString()}
                      </div>
                    )}
                  </td>
                  <td>{email.to}</td>
                  <td className="max-w-xs">
                    <div className="line-clamp-1 font-semibold" title={email.subject}>
                      {email.subject}
                    </div>
                  </td>
                  <td>
                    {email.entityType || "—"}
                    {email.entityId && (
                      <div className="max-w-32 truncate text-xs text-slate-500">
                        {email.entityId}
                      </div>
                    )}
                  </td>
                  <td>
                    <StatusPill status={email.status} />
                  </td>
                  <td className="max-w-sm">
                    <details>
                      <summary className="cursor-pointer py-2 text-sm font-semibold text-blue-700">
                        View details
                      </summary>
                      <dl className="mt-2 space-y-2 text-xs text-slate-600">
                        <div>
                          <dt className="font-bold text-slate-800">Full subject</dt>
                          <dd className="break-words">{email.subject}</dd>
                        </div>
                        <div>
                          <dt className="font-bold text-slate-800">Message preview</dt>
                          <dd className="max-h-32 overflow-auto whitespace-pre-line">{email.body}</dd>
                        </div>
                        {(email.providerMessageId || email.error) && (
                          <div>
                            <dt className="font-bold text-slate-800">
                              {email.error ? "Provider error" : "Provider message ID"}
                            </dt>
                            <dd className="break-all">{email.error || email.providerMessageId}</dd>
                          </div>
                        )}
                      </dl>
                    </details>
                  </td>
                  <td>
                    {email.status !== "SENT" ? (
                      <button
                        className="btn-secondary"
                        onClick={() => retry(email.id)}
                        disabled={busy === email.id || !configured}
                      >
                        <Send size={14} className="mr-2 inline" />
                        {busy === email.id ? "Sending..." : "Retry"}
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
              {!emails.length && (
                <tr>
                  <td colSpan={7} className="text-center text-slate-500">
                    Purchase-order emails will appear here when POs are issued.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
