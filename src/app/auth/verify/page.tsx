"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { HexButtonLink } from "@/components/HexButton";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

function VerifyContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const [resending, setResending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function handleResend() {
    if (!email) return;
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    setResending(true);
    setStatus(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/upload`,
        },
      });
      setStatus(error ? error.message : "Verification email resent.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <div className="rounded bg-panel p-8">
        <h1 className="num m-0 text-[44px] leading-none text-ink">Verify your email</h1>
        <p className="mt-3 text-base text-ink-soft">
          We sent a confirmation link to{" "}
          <strong className="font-semibold text-ink">{email || "your email address"}</strong>.
          Open the link in that email to activate your account and unlock game uploads.
        </p>

        {status && (
          <div className="mt-4 rounded border border-vp-greenery bg-oxide px-3 py-2 text-sm text-ink">
            {status}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <HexButtonLink href="/auth/login">Back to sign in</HexButtonLink>
          {email && (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="inline-flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-muted hover:text-accent disabled:opacity-60"
            >
              {resending ? "Resending..." : "Resend verification email"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-muted">Loading...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
