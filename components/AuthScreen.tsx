"use client";
import { useSectionVisit } from "./useSectionVisit";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Github } from "lucide-react";
import { authClient } from "../lib/auth-client";

type Provider = "google" | "github";
export function AuthScreen({
  signup,
  providers,
  query,
  providerError,
}: {
  signup: boolean;
  providers: Record<Provider, boolean>;
  query: string;
  providerError: boolean;
}) {
  useSectionVisit(signup ? "signup" : "login");
  const [error, setError] = useState(
    providerError
      ? "Provider sign-in did not finish. Try again or use email."
      : "",
  );
  const [busy, setBusy] = useState(false);
  const callbackURL = "/" + query;
  const registrationURL = callbackURL + (query ? "&" : "?") + "welcome=1";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const email = String(fields.get("email")).trim(),
      password = String(fields.get("password"));
    setBusy(true);
    setError("");
    try {
      const result = signup
        ? await authClient.signUp.email({
            email,
            password,
            name: email.split("@")[0],
            callbackURL: registrationURL,
          })
        : await authClient.signIn.email({ email, password, callbackURL });
      if (result.error)
        throw new Error(
          result.error.message || "Please check your details and try again.",
        );
      window.location.replace(signup ? registrationURL : callbackURL);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not connect. Please try again.",
      );
      setBusy(false);
    }
  }
  async function social(provider: Provider) {
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL,
        newUserCallbackURL: registrationURL,
        errorCallbackURL:
          (signup ? "/signup" : "/login") +
          (query ? query + "&" : "?") +
          "error=provider",
      });
      if (result.error)
        throw new Error(result.error.message || "Sign-in could not start.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not connect. Please try again.",
      );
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
        <h1>{signup ? "Create an account" : "Log in"}</h1>
        <form onSubmit={submit}>
          <label>
            Email
            <input
              required
              type="email"
              autoComplete="email"
              name="email"
              maxLength={254}
            />
          </label>
          <label>
            Password
            <input
              required
              type="password"
              name="password"
              minLength={signup ? 8 : undefined}
              maxLength={128}
              placeholder={signup ? "At least 8 characters" : undefined}
              autoComplete={signup ? "new-password" : "current-password"}
            />
          </label>
          {!signup && (
            <Link href={"/forgot-password" + query}>Forgot password?</Link>
          )}
          <button disabled={busy} className="gold-button">
            {signup ? "Sign up" : "Log in"} <ArrowRight />
          </button>
        </form>
        {Object.values(providers).some(Boolean) && (
          <div className="auth-divider">or</div>
        )}
        {(["google", "github"] as const)
          .filter((p) => providers[p])
          .map((p) => (
            <button
              key={p}
              type="button"
              className="outline auth-provider"
              disabled={busy}
              onClick={() => social(p)}
            >
              {p === "github" ? <Github /> : <b aria-hidden="true">G</b>}
              Continue with {p === "google" ? "Google" : "GitHub"}
            </button>
          ))}
        {error && <p role="alert">{error}</p>}
        <p className="auth-switch">
          {signup ? "Already have an account?" : "New to PATANGBAAAZ?"}{" "}
          <Link href={(signup ? "/login" : "/signup") + query}>
            {signup ? "Log in" : "Sign up"}
          </Link>
        </p>
      </section>
    </main>
  );
}
