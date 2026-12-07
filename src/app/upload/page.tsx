import Link from "next/link";
import { Lock, MailWarning } from "lucide-react";
import { UploadWizard } from "@/components/UploadWizard";
import { getAuthSession } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const session = await getAuthSession();

  if (!session.demoMode && !session.user) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-white">Verified account required</h1>
          <p className="mt-2 text-sm text-slate-400">
            Anyone can browse Mars Ledger dashboards publicly, but uploading new Terraforming Mars
            games requires a free email-verified account.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/auth/signup"
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-500"
            >
              Create account
            </Link>
            <Link
              href="/auth/login"
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!session.demoMode && session.user && !session.user.emailVerified) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <div className="rounded-2xl border border-amber-500/30 bg-[#111827] p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <MailWarning className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-white">Verify your email first</h1>
          <p className="mt-2 text-sm text-slate-300">
            Your account ({session.user.email}) is signed in, but your email isn&apos;t verified yet.
            Click the verification link in your inbox, then refresh this page.
          </p>
          <Link
            href={`/auth/verify?email=${encodeURIComponent(session.user.email)}`}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-500"
          >
            Resend verification link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Upload Game Result
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Upload your end-game standings screenshot from{" "}
          <span className="font-mono text-slate-300">terraforming-mars.herokuapp.com</span>{" "}
          (required) and optionally attach the full <span className="font-mono text-slate-300">.txt</span>{" "}
          game log for card, milestone, colony, and attack analytics.
        </p>
      </div>

      <UploadWizard demoMode={session.demoMode} />
    </div>
  );
}
