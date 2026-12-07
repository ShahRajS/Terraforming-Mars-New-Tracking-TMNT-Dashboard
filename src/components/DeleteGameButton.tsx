"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DeleteGameButton({ gameId }: { gameId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/games/${gameId}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/games");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-accent bg-panel px-4 py-2 text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-oxide"
      >
        Delete game
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={deleting}
        onClick={handleDelete}
        className="inline-flex min-h-[44px] cursor-pointer items-center rounded bg-accent px-4 py-2 text-sm font-semibold text-oxide disabled:opacity-60"
      >
        {deleting ? "Deleting..." : "Confirm delete"}
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="inline-flex min-h-[44px] cursor-pointer items-center rounded border border-line bg-panel px-4 py-2 text-sm text-ink-soft hover:text-ink"
      >
        Cancel
      </button>
    </div>
  );
}
