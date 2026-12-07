"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { HexButton } from "@/components/HexButton";
import type { PlayerAliasRow } from "@/lib/types";

export function AliasManager({
  aliases,
  canEdit,
}: {
  aliases: PlayerAliasRow[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [alias, setAlias] = useState("");
  const [canonicalName, setCanonicalName] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      const res = await fetch("/api/aliases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alias, canonicalName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Could not save alias.");
        return;
      }
      setAlias("");
      setCanonicalName("");
      setMessage(`Merged "${data.alias}" into "${data.canonicalName}".`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded bg-panel p-6">
      <div>
        <h2 className="num m-0 text-[36px] leading-none text-ink">Player aliases</h2>
        <p className="mt-1 text-sm text-muted">
          Combine alternate names used on herokuapp (for example, <code className="text-ink">yb</code>{" "}
          to <code className="text-ink">Yeongbok</code>) so stats stay unified. Case-only
          differences are merged automatically.
        </p>
      </div>

      {aliases.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {aliases.map((a) => (
            <span
              key={a.alias}
              className="inline-flex items-center gap-2 rounded border border-line bg-oxide px-3 py-1.5 text-sm text-ink"
            >
              <span className="text-muted">{a.alias}</span>
              <span className="text-accent">→</span>
              <strong className="font-semibold">{a.canonical_name}</strong>
            </span>
          ))}
        </div>
      )}

      {canEdit ? (
        <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-4 pt-2">
          <div>
            <label htmlFor="alias-in" className="mb-1 block text-sm text-ink-soft">
              Alias name
            </label>
            <input
              id="alias-in"
              type="text"
              required
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="yb"
              className="field-input w-44"
            />
          </div>
          <div>
            <label htmlFor="canonical-in" className="mb-1 block text-sm text-ink-soft">
              Main player name
            </label>
            <input
              id="canonical-in"
              type="text"
              required
              value={canonicalName}
              onChange={(e) => setCanonicalName(e.target.value)}
              placeholder="Yeongbok"
              className="field-input w-48"
            />
          </div>
          <HexButton type="submit" disabled={saving}>
            {saving ? "Merging..." : "Merge alias"}
          </HexButton>
          {message && <p className="w-full text-sm text-ink-soft">{message}</p>}
        </form>
      ) : (
        <p className="text-sm text-muted">
          Sign in with a verified account to add or update player aliases.
        </p>
      )}
    </section>
  );
}
