"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Factory } from "lucide-react";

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

  return <main className="login-page">
    <div className="login-brand-panel">
      <div className="login-brand-lockup">
        <span className="login-brand-icon"><Factory aria-hidden="true" size={22} strokeWidth={1.7}/></span>
        <span><strong>PolyFlow</strong><small>Operations ERP</small></span>
      </div>
      <div>
        <p className="login-eyebrow">Manufacturing, connected</p>
        <h2>Run the plant from one clear operating view.</h2>
        <p>Plan demand, secure materials, track every lot, and keep production moving without losing the thread.</p>
      </div>
      <div className="login-signal-row" aria-label="Operational areas">
        <span>Planning</span><span>Inventory</span><span>Production</span>
      </div>
    </div>

    <div className="login-form-panel">
      <div className="login-form-wrap">
        <div className="login-mobile-brand"><Factory aria-hidden="true" size={18}/><span>PolyFlow</span></div>
        <p className="login-eyebrow">Secure workspace</p>
        <h1>Welcome back</h1>
        <p className="login-form-intro">Sign in to continue to your operations workspace.</p>
        {error && <div role="alert" className="login-error">{error}</div>}
        <form onSubmit={submit} className="mt-8 space-y-5">
          <div><label htmlFor="email" className="label">Email address</label><input id="email" className="input" type="email" name="email" autoComplete="username" defaultValue="admin@polyflow.local" required/></div>
          <div><label htmlFor="password" className="label">Password</label><input id="password" className="input" type="password" name="password" autoComplete="current-password" defaultValue="demo123" required/></div>
          <button className="btn-primary w-full gap-2" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
            {!busy && <ArrowRight aria-hidden="true" size={17} strokeWidth={1.8}/>}
          </button>
        </form>
        <p className="login-demo">Demo access <span>admin@polyflow.local</span> <span>demo123</span></p>
      </div>
    </div>
  </main>;
}
