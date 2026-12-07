"use client";

import { useRouter } from "next/navigation";
import { GitMerge, Loader2 } from "lucide-react";
import { useState } from "react";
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
    <section className="rounded-xl border border-slate-800 bg-[#111827] p-5 space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <GitMerge className="h-5 w-5 text-blue-400" aria-hidden="true" />
          Player Aliases
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Combine alternate names used on herokuapp (for example, <code className="text-slate-200">yb</code> →{" "}
          <code className="text-slate-200">Yeongbok</code>) so stats stay unified.
        </p>
      </div>

      {aliases.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {aliases.map((a) => (
            <span
              key={a.alias}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d1424] px-3 py-1 text-xs text-slate-200"
            >
              <code className="text-slate-400">{a.alias}</code>
              <span className="text-orange-400">→</span>
              <strong>{a.canonical_name}</strong>
            </span>
          ))}
        </div>
      )}

      {canEdit ? (
        <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="alias-in" className="mb-1 block text-xs text-slate-400">
              Alias name
            </label>
            <input
              id="alias-in"
              type="text"
              required
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="e.g. yb"
              className="field-input w-40"
            />
          </div>
          <div>
            <label htmlFor="canonical-in" className="mb-1 block text-xs text-slate-400">
              Main player name
            </label>
            <input
              id="canonical-in"
              type="text"
              required
              value={canonicalName}
              onChange={(e) => setCanonicalName(e.target.value)}
              placeholder="e.g. Yeongbok"
              className="field-input w-44"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Merge alias
          </button>
          {message && <p className="w-full text-xs text-emerald-300">{message}</p>}
        </form>
      ) : (
        <p className="text-xs text-slate-500">
          Sign in with a verified account to add or update player aliases.
        </p>
      )}
    </section>
  );
}
