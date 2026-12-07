"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MailCheck, RefreshCw } from "lucide-react";
import { Suspense, useState } from "react";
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
    <div className="mx-auto max-w-md py-10">
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-8 text-center shadow-xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
          <MailCheck className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-white">Verify your email</h1>
        <p className="mt-2 text-sm text-slate-300">
          We sent a confirmation link to{" "}
          <span className="font-semibold text-white">{email || "your email address"}</span>. Click
          the link in that email to activate your account and unlock game uploads.
        </p>

        {status && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-slate-800/80 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{status}</span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3">
          {email && (
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${resending ? "animate-spin" : ""}`} />
              {resending ? "Resending..." : "Resend verification email"}
            </button>
          )}
          <Link
            href="/auth/login"
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-500"
          >
            Back to Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-slate-400">Loading...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
