import Link from "next/link";
import { HexButtonLink } from "@/components/HexButton";
import { UploadWizard } from "@/components/UploadWizard";
import { getAuthSession } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const session = await getAuthSession();

  if (!session.demoMode && !session.user) {
    return (
      <div className="mx-auto max-w-lg px-5 py-16">
        <div className="rounded bg-panel p-8">
          <h1 className="num m-0 text-[40px] leading-none text-ink">Verified account required</h1>
          <p className="mt-3 text-base text-ink-soft">
            Anyone can browse Mars Ledger dashboards publicly, while uploading new Terraforming
            Mars games requires a free email-verified account.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <HexButtonLink href="/auth/signup">Create account</HexButtonLink>
            <Link
              href="/auth/login"
              className="inline-flex min-h-[44px] items-center px-3 text-base font-semibold text-ink transition-colors hover:text-accent"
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
      <div className="mx-auto max-w-lg px-5 py-16">
        <div className="rounded border border-accent bg-panel p-8">
          <h1 className="num m-0 text-[40px] leading-none text-ink">Verify your email first</h1>
          <p className="mt-3 text-base text-ink-soft">
            Your account ({session.user.email}) is signed in, but your email is not verified yet.
            Click the verification link in your inbox, then refresh this page.
          </p>
          <div className="mt-6">
            <HexButtonLink href={`/auth/verify?email=${encodeURIComponent(session.user.email)}`}>
              Resend verification link
            </HexButtonLink>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1360px] space-y-8 px-5 py-8 sm:px-14 sm:py-10">
      <div>
        <h1 className="num m-0 text-[52px] leading-[0.95] text-ink">Upload a game</h1>
        <p className="mt-2 max-w-2xl text-base text-ink-soft">
          Upload an end-game standings screenshot from terraforming-mars.herokuapp.com (required)
          and optionally attach the full .txt game log for card, milestone, colony, and attack
          analytics.
        </p>
      </div>

      <UploadWizard demoMode={session.demoMode} />
    </div>
  );
}
