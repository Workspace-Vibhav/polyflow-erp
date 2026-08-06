"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { CircleCheck, Database, Factory, ShieldCheck } from "@/components/icons";

const payloadExample = `{
  "externalRef": "plc-m01-20260726-a-000184",
  "source": "SENSOR",
  "timestamp": "2026-07-26T08:42:15.000Z",
  "shift": "A",
  "machineCode": "M-01",
  "gradeCode": "G1",
  "inputKg": 2520,
  "outputKg": 2405,
  "bagCount": 96,
  "bagWeightKg": 25,
  "supervisor": "Line 1 PLC",
  "notes": "Closed shift batch"
}`;

function CodeBlock({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setAnnouncement("Copied to clipboard.");
      window.setTimeout(() => {
        setCopied(false);
        setAnnouncement("");
      }, 1500);
    } catch {
      setAnnouncement("Could not copy to clipboard.");
    }
  }

  return (
    <div className="relative min-w-0 max-w-full overflow-hidden rounded-xl bg-slate-950 text-slate-100">
      <button
        className="absolute right-3 top-3 min-h-10 min-w-10 rounded-md bg-slate-800 px-3 py-2 text-xs font-bold hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        onClick={() => void copy()}
        type="button"
        aria-label="Copy code to clipboard"
      >
        {copied ? "Copied" : "Copy"}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
      <pre className="max-w-full overflow-x-auto p-4 pr-20 text-xs leading-6">
        <code>{value}</code>
      </pre>
    </div>
  );
}

export default function IntegrationsPage() {
  const [origin, setOrigin] = useState("https://your-erp-host.example");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const endpoint = `${origin}/api/production-entries/ingest`;
  const curlExample = useMemo(
    () => `curl --request POST '${endpoint}' \\
  --header 'Authorization: Bearer YOUR_INGEST_API_KEY' \\
  --header 'Content-Type: application/json' \\
  --data '${payloadExample.replaceAll("\n", "").replaceAll("  ", "")}'`,
    [endpoint],
  );

  return (
    <>
      <PageHeader
        title="Production Integrations"
        description="Connect PLCs, weigh scales, vision counters, and edge gateways to the production ledger."
        actions={
          <Link className="btn-secondary" href="/machine-dashboard">
            <Factory size={15} className="mr-2 inline" />
            Open Machine Dashboard
          </Link>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1.4fr_.8fr]">
        <section className="card min-w-0 p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <Database size={22} />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold">Production ingestion endpoint</h2>
              <p className="mt-1 text-sm text-slate-500">
                Send one completed, reconciled machine run per request. Accepted sources are
                <b> SENSOR</b> and <b>CAMERA</b>.
              </p>
            </div>
          </div>
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-[11px] font-black tracking-wider text-slate-400">POST</div>
            <div className="mt-1 break-all font-mono text-sm font-bold text-slate-800">{endpoint}</div>
          </div>

          <h3 className="mb-2 mt-6 text-sm font-bold">Request body</h3>
          <CodeBlock value={payloadExample} />

          <h3 className="mb-2 mt-6 text-sm font-bold">cURL</h3>
          <CodeBlock value={curlExample} />
        </section>

        <div className="min-w-0 space-y-5">
          <section className="card p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck size={19} className="text-emerald-700" />
              <h2 className="font-bold">Authentication</h2>
            </div>
            <ol className="mt-4 space-y-3 text-sm text-slate-600">
              <li>
                <b className="text-slate-900">1. Set the server secret.</b>
                <div className="mt-1 rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">
                  INGEST_API_KEY=&lt;long-random-secret&gt;
                </div>
              </li>
              <li>
                <b className="text-slate-900">2. Send it as a Bearer token.</b>
                <div className="mt-1 rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs">
                  Authorization: Bearer &lt;secret&gt;
                </div>
              </li>
              <li>
                The legacy <span className="font-mono text-xs">SENSOR_INGEST_KEY</span> environment
                variable and <span className="font-mono text-xs">x-ingest-key</span> header remain
                supported during migration.
              </li>
            </ol>
            <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">
              Keep the key on the edge gateway or device secret store. Never embed it in browser-side
              JavaScript or camera dashboard URLs.
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-bold">Capture contract</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-600">
              <li className="flex gap-2">
                <CircleCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>
                  <b className="text-slate-900">externalRef</b> is the device event ID. Retrying the
                  same event is safe and returns the existing entry.
                </span>
              </li>
              <li className="flex gap-2">
                <CircleCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>
                  <b className="text-slate-900">timestamp</b> must be ISO 8601 with a timezone.
                  Machine and grade codes must already exist in ERP.
                </span>
              </li>
              <li className="flex gap-2">
                <CircleCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>
                  Input must be at least output. Inventory is issued by recipe and finished goods are
                  credited atomically.
                </span>
              </li>
              <li className="flex gap-2">
                <CircleCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>
                  A new event returns <b className="text-slate-900">201</b>; a safe retry returns
                  <b className="text-slate-900"> 200</b> with <span className="font-mono">duplicate: true</span>.
                </span>
              </li>
            </ul>
          </section>
        </div>
      </div>

      <section className="card mt-5 overflow-hidden">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-bold">Field mapping</h2>
          <p className="text-xs text-slate-500">Recommended mappings for both PLC and vision systems.</p>
        </div>
        <div className="table-wrap">
          <table className="erp-table">
            <thead>
              <tr>
                <th>ERP field</th>
                <th>Sensor / PLC</th>
                <th>Camera / vision</th>
                <th>Validation</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>externalRef</b></td>
                <td>PLC event or batch ID</td>
                <td>Camera event ID</td>
                <td>Unique, 3–128 characters</td>
              </tr>
              <tr>
                <td><b>inputKg</b></td>
                <td>Hopper/load-cell total</td>
                <td>Upstream scale or batch value</td>
                <td>Positive; at least outputKg</td>
              </tr>
              <tr>
                <td><b>outputKg</b></td>
                <td>Discharge scale total</td>
                <td>bagCount × calibrated bagWeightKg</td>
                <td>Positive</td>
              </tr>
              <tr>
                <td><b>bagCount</b></td>
                <td>Counter register</td>
                <td>Validated object count</td>
                <td>Whole number, zero or greater</td>
              </tr>
              <tr>
                <td><b>machineCode / gradeCode</b></td>
                <td>Recipe context</td>
                <td>Edge gateway configuration</td>
                <td>Existing ERP codes</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
