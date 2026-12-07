import { Info } from "lucide-react";

export function DemoBanner() {
  return (
    <div
      role="status"
      className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs sm:text-sm text-amber-200"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
        <p>
          <strong>Demo Preview Mode:</strong> Showing your 2 sample screenshots and parsed game log.
          Add <code className="rounded bg-amber-950/60 px-1.5 py-0.5 text-amber-100">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
          and <code className="rounded bg-amber-950/60 px-1.5 py-0.5 text-amber-100">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
          in <code className="rounded bg-amber-950/60 px-1.5 py-0.5 text-amber-100">.env.local</code> (or Vercel) to enable live accounts, email verification, and game publishing.
        </p>
      </div>
    </div>
  );
}
