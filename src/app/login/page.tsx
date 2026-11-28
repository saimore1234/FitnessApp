"use client";

import { useState, type FormEvent } from "react";
import { Button, Field, Input } from "@/components/ui";
import { ALLOW_SIGNUP, HAS_SUPABASE } from "@/lib/env";
import { browserClient } from "@/lib/supabase/client";

export default function Login() {
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = { email: String(form.get("email")), password: String(form.get("password")) };
    setBusy(true);
    setMessage(null);
    try {
      const auth = browserClient().auth;
      const { data, error } = signup ? await auth.signUp(credentials) : await auth.signInWithPassword(credentials);
      if (error) setMessage(error.message);
      else if (data.session) location.assign("/");
      else setMessage("Account created. Confirm it from the email we sent, then sign in.");
    } catch {
      setMessage("Could not reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">FitDay</h1>
        <p className="text-muted">Your daily fitness coach.</p>
      </div>
      {HAS_SUPABASE ? (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email">
            <Input name="email" type="email" autoComplete="email" required />
          </Field>
          <Field label="Password">
            <Input name="password" type="password" minLength={8} autoComplete={signup ? "new-password" : "current-password"} required />
          </Field>
          {message && (
            <p role="alert" className="text-warn text-sm">
              {message}
            </p>
          )}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
          </Button>
          {ALLOW_SIGNUP && (
            <button type="button" className="text-muted w-full text-sm underline" onClick={() => setSignup(!signup)}>
              {signup ? "I already have an account" : "Create my account"}
            </button>
          )}
        </form>
      ) : (
        <div className="space-y-3">
          <p className="text-muted text-sm">Sign-in is not configured. FitDay is running in device-only mode.</p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="bg-accent text-accent-ink block rounded-xl px-5 py-3 text-center font-medium">
            Open FitDay
          </a>
        </div>
      )}
    </main>
  );
}
