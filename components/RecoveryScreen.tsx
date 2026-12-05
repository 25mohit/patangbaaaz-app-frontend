"use client";
import { useSectionVisit } from "./useSectionVisit";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { authClient } from "../lib/auth-client";

export function RecoveryScreen({
  reset,
  token,
  query,
}: {
  reset: boolean;
  token: string;
  query: string;
}) {
  useSectionVisit(reset ? "reset-password" : "forgot-password");
  const [finished, setFinished] = useState(false);
  const [invalid, setInvalid] = useState(reset && !token);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const password = String(fields.get("password") ?? "");
      if (reset && password !== fields.get("confirm")) {
        setError("The passwords don’t match. Enter them again.");
        return;
      }
      const result = reset
        ? await authClient.resetPassword({ token, newPassword: password })
        : await authClient.requestPasswordReset({
            email: String(fields.get("email")).trim(),
            redirectTo: "/reset-password" + query,
          });
      if (result.error) {
        if (reset && result.error.code === "INVALID_TOKEN") setInvalid(true);
        else
          setError(
            result.error.status === 429
              ? "Too many attempts. Please try again later."
              : "Could not complete the request. Please try again.",
          );
        return;
      }
      setFinished(true);
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <Link href="/" className="back-key">
        <ArrowLeft /> Back to game
      </Link>
      <section className="auth-panel">
        <p className="auth-brand">PATANGBAAAZ</p>
        <h1>{reset ? "Reset password" : "Forgot password?"}</h1>
        {invalid ? (
          <>
            <p role="alert">This reset link is invalid or has expired.</p>
            <p className="auth-switch">
              <Link href={"/forgot-password" + query}>Request a new link</Link>
            </p>
          </>
        ) : finished ? (
          <p role="status">
            {reset
              ? "Your password has been changed. Log in with your new password."
              : "If an account exists for that email, check your inbox for a password reset link."}
          </p>
        ) : (
          <form method="post" onSubmit={submit}>
            {reset ? (
              <>
                <label>
                  New password
                  <input
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    placeholder="At least 8 characters"
                    required
                  />
                </label>
                <label>
                  Confirm new password
                  <input
                    type="password"
                    name="confirm"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                  />
                </label>
              </>
            ) : (
              <label>
                Account email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                />
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="gold-button" disabled={busy}>
              {reset ? "Save new password" : "Send reset link"} <ArrowRight />
            </button>
          </form>
        )}
        <p className="auth-switch">
          <Link href={"/login" + query}>Back to log in</Link>
        </p>
      </section>
    </main>
  );
}
