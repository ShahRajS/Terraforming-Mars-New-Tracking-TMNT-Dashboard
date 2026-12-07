"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HexButton } from "@/components/HexButton";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

export default function SignUpPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setError(
        "Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable account creation."
      );
      return;
    }

    setLoading(true);
    try {
      const origin = window.location.origin;
      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=/upload`,
          data: {
            display_name: displayName.trim() || email.split("@")[0],
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      router.push(`/auth/verify?email=${encodeURIComponent(email.trim())}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <div className="rounded bg-panel p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="num m-0 text-[44px] leading-none text-ink">Create an account</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Verify your email to upload Terraforming Mars games and manage player aliases.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded border border-accent bg-oxide p-3.5 text-sm text-ink"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="full-name" className="mb-1.5 block text-sm font-semibold text-ink">
              Display name
            </label>
            <input
              id="full-name"
              name="full-name"
              type="text"
              autoComplete="name"
              enterKeyHint="next"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Raj"
              className="field-input"
            />
            <div className="field-error">Enter a display name of at least 2 characters.</div>
          </div>

          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-semibold text-ink">
              Email address
            </label>
            <span id="email-hint" className="mb-1.5 block text-xs text-muted">
              We will send a verification link to this address.
            </span>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
              aria-describedby="email-hint"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="field-input"
            />
            <div className="field-error">
              Enter a valid email address (for example, you@example.com).
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="new-password" className="text-sm font-semibold text-ink">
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
            <span id="password-rules" className="mb-1.5 block text-xs text-muted">
              At least 8 characters. Password managers and pasting are supported.
            </span>
            <input
              id="new-password"
              name="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              enterKeyHint="done"
              required
              minLength={8}
              aria-describedby="password-rules"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
            />
            <div className="field-error">Password must be at least 8 characters long.</div>
          </div>

          <HexButton type="submit" disabled={loading} className="w-full [&>.hex-btn-fill]:w-full">
            {loading ? "Creating account..." : "Create account"}
          </HexButton>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href="/auth/login" className="font-semibold text-accent hover:text-ink">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
