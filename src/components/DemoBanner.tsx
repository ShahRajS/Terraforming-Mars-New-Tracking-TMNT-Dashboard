export function DemoBanner() {
  return (
    <div
      role="status"
      className="border-y border-line bg-panel px-5 py-2.5 text-sm text-ink-soft sm:px-14"
    >
      <div className="mx-auto max-w-[1248px]">
        <strong className="font-semibold text-ink">Demo preview:</strong> Showing sample games. Add{" "}
        <code className="text-accent">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
        <code className="text-accent">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable live accounts
        and publishing.
      </div>
    </div>
  );
}
