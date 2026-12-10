"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { joinRoomAction } from "@/app/play/actions";
import type { JoinRoomResult } from "@/lib/types";

export const JOIN_ERRORS: Record<Extract<JoinRoomResult, { ok: false }>["error"], string> = {
  ROOM_NOT_FOUND: "There’s no room with that code. Check the code on the screen.",
  ROOM_ENDED: "That room has finished.",
  NAME_TAKEN: "Someone in this room already has that name. Try another.",
  NAME_NOT_ALLOWED: "Please choose a different name.",
  INVALID_NAME: "Enter a name of up to 24 characters.",
};

/** Room code + name → straight into the room. `fixedCode` hides the code field (the /play/[code] page). */
export function JoinRoomForm({ fixedCode, onJoined }: { fixedCode?: string; onJoined?: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState(fixedCode ?? "");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const result = await joinRoomAction({ code, name });
      if (!result.ok) return setError(JOIN_ERRORS[result.error]);
      if (onJoined) onJoined();
      else router.push(`/play/${code.trim().toUpperCase()}`);
    });
  };

  const field = "w-full rounded-2xl border border-rule bg-black px-5 py-4 text-lg outline-none transition-colors placeholder:text-ash focus:border-white";
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {!fixedCode && (
        <label className="block">
          <span className="mb-2 block text-sm text-graphite">Room code</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="ABC234"
            required
            className={`${field} font-semibold tracking-[0.3em] uppercase`}
          />
        </label>
      )}
      <label className="block">
        <span className="mb-2 block text-sm text-graphite">Your name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 24))}
          autoComplete="nickname"
          placeholder="How you’ll appear on the leaderboard"
          required
          className={field}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || code.length !== 6 || !name.trim()}
        className="mt-1 rounded-full bg-white px-6 py-4 text-lg font-medium text-black transition-[transform,opacity] hover:scale-[1.02] disabled:opacity-40 disabled:hover:scale-100"
      >
        {pending ? "Joining…" : "Join room"}
      </button>
    </form>
  );
}
