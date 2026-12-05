"use client";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch("/api/auth/operations/" + path, {
    ...options,
    cache: "no-store",
    credentials: "same-origin",
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw Object.assign(
      new Error(body.message || "Could not reach the operations service."),
      { status: response.status },
    );
  return body;
}
export const post = (path: string, body: unknown) =>
  request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
export function Brand() {
  return (
    <div className="ops-brand">
      <Image src="/icon.svg" width={32} height={32} alt="" />
      <div>
        PATANGBAAAZ<small>OPERATIONS</small>
      </div>
    </div>
  );
}
export function Login({ onSuccess }: { onSuccess: () => void }) {
  const [challenge, setChallenge] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      await post(challenge ? "verify" : "login", values);
      if (challenge) onSuccess();
      else setChallenge(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="ops ops-gate">
      <div className="ops-login">
        <Brand />
        <div className="ops-lock">
          <ShieldCheck />
        </div>
        <h1>{challenge ? "Verify your email" : "Administrator sign-in"}</h1>
        <p>
          {challenge
            ? "Enter the six-digit code sent to the administrator inbox. It expires in five minutes."
            : "Sign in to view game activity and database statistics."}
        </p>
        <form key={String(challenge)} onSubmit={submit}>
          {challenge ? (
            <label>
              Email code
              <input
                autoFocus
                name="code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                required
              />
            </label>
          ) : (
            <>
              <label>
                Administrator email
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
            </>
          )}
          {error && (
            <p role="alert" className="ops-error">
              {error}
            </p>
          )}
          <button className="ops-accent" disabled={busy}>
            {busy
              ? "Please wait…"
              : challenge
                ? "Verify and sign in"
                : "Send sign-in code"}{" "}
            <ArrowRight />
          </button>
        </form>
        {challenge && (
          <button
            className="ops-link"
            disabled={busy}
            onClick={() => {
              setChallenge(false);
              setError("");
            }}
          >
            Start again / request a new code
          </button>
        )}
      </div>
    </main>
  );
}
