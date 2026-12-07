"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { HexButton } from "@/components/HexButton";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError === "verification_failed"
      ? "Verification link expired or invalid. Sign in or request a new link below."
      : null
  );
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resentNotice, setResentNotice] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setUnverifiedEmail(null);
    setResentNotice(false);

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable sign-in."
      );
      return;
    }

    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        if (signInError.message.toLowerCase().includes("email not confirmed")) {
          setUnverifiedEmail(email.trim());
        }
        setError(signInError.message);
        return;
      }

      router.push("/upload");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sign in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    const targetEmail = unverifiedEmail || email.trim();
    if (!targetEmail) return;
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    setResending(true);
    setResentNotice(false);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: targetEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/upload`,
        },
      });
      if (resendErr) setError(resendErr.message);
      else setResentNotice(true);
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <div className="rounded bg-panel p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="num m-0 text-[44px] leading-none text-ink">Sign in</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Access game uploads, screenshot extraction, and player alias management.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 space-y-2 rounded border border-accent bg-oxide p-3.5 text-sm text-ink"
          >
            <p>{error}</p>
            {unverifiedEmail && (
              <button
                type="button"
                disabled={resending}
                onClick={handleResendVerification}
                className="cursor-pointer text-sm font-semibold text-accent underline hover:text-ink"
              >
                {resending ? "Sending..." : "Resend verification email"}
              </button>
            )}
          </div>
        )}

        {resentNotice && (
          <div
            role="status"
            className="mb-5 rounded border border-vp-greenery bg-oxide p-3.5 text-sm text-ink"
          >
            Verification email sent. Check your inbox and spam folder.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-ink">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="field-input"
            />
            <div className="field-error">Enter a valid email address.</div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="password" className="text-sm font-semibold text-ink">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="cursor-pointer text-xs font-semibold text-muted hover:text-accent"
              >
                {showPassword ? "Hide password" : "Show password"}
              </button>
            </div>
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              enterKeyHint="done"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
            />
          </div>

          <HexButton type="submit" disabled={loading} className="w-full [&>.hex-btn-fill]:w-full">
            {loading ? "Signing in..." : "Sign in"}
          </HexButton>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Need an account?{" "}
          <Link href="/auth/signup" className="font-semibold text-accent hover:text-ink">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-muted">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
