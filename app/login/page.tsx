"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Factory } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });
    const data = await response.json() as any;
    if (!response.ok) {
      setError(data.error || "Sign in failed");
      setBusy(false);
      return;
    }
    const destination = new URLSearchParams(window.location.search).get("next");
    router.replace(destination?.startsWith("/") ? destination : "/dashboard");
    router.refresh();
  }

  return <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5">
    <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl">
      <div className="mb-7 flex items-center gap-3">
        <span className="rounded-2xl bg-blue-600 p-3 text-white"><Factory size={24}/></span>
        <div><div className="text-xl font-black">PolyFlow ERP</div><div className="text-xs text-slate-500">Manufacturing control system</div></div>
      </div>
      <h1 className="text-2xl font-black">Welcome back</h1>
      <p className="mt-1 text-sm text-slate-500">Sign in to sales, planning, procurement, stores, and production.</p>
      {error && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div><label className="label">Email</label><input className="input" type="email" name="email" defaultValue="admin@polyflow.local" required/></div>
        <div><label className="label">Password</label><input className="input" type="password" name="password" defaultValue="demo123" required/></div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
      </form>
      <p className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Demo administrator: admin@polyflow.local / demo123</p>
    </div>
  </main>;
}
