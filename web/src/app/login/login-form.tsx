"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const ALLOWED_DOMAINS = ["leaderedutech.com", "leaderlifesciences.com", "leaderhealthcaregroup.com"];

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error"));
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const domain = email.split("@")[1]?.toLowerCase();
    if (!domain || !ALLOWED_DOMAINS.includes(domain)) {
      setError("Use your Leader company email address.");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setError(error.message);
      router.replace(next);
      router.refresh();
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      setBusy(false);
      if (error) {
        return setError(
          error.message.includes("Database error")
            ? "Sign-up is restricted to Leader company email addresses."
            : error.message,
        );
      }
      if (data.session) {
        router.replace("/");
        router.refresh();
      } else {
        setInfo("Account created. Confirm your email from the link we sent, then sign in.");
        setMode("signin");
      }
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="mb-6">
        <h1 className="text-[18px] font-semibold">{mode === "signin" ? "Sign in" : "Create your account"}</h1>
        <p className="mt-1 text-muted">Use your Leader work email.</p>
      </div>
      {mode === "signup" && (
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">Work email</label>
        <input
          id="email"
          type="email"
          className="input"
          placeholder="you@leaderedutech.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          className="input"
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
        />
      </div>
      {error && <p className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-red-800">{error}</p>}
      {info && <p className="rounded-[6px] border border-[#BFDCD9] bg-accent-soft px-3 py-2 text-accent">{info}</p>}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? (mode === "signin" ? "Signing in…" : "Creating account…") : mode === "signin" ? "Sign in" : "Create account"}
      </button>
      <p className="text-center text-muted">
        {mode === "signin" ? "First time here?" : "Already have an account?"}{" "}
        <button
          type="button"
          className="font-medium text-accent hover:underline"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
          }}
        >
          {mode === "signin" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </form>
  );
}
