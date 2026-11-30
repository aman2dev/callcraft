"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError, createRoom, fetchRoom } from "@/lib/api";
import { normalizeRoomId } from "@/lib/utils";
import {
  ArrowRightIcon,
  LinkIcon,
  SparklesIcon,
  UsersIcon,
} from "./icons";

type Mode = "create" | "join";

const INPUT_CLASS =
  "w-full rounded-xl border border-white/10 bg-black/25 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-accent-400/50 focus:ring-2 focus:ring-accent-500/20";

export function LobbyForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("create");
  const [displayName, setDisplayName] = useState("");
  const [title, setTitle] = useState("");
  const [roomId, setRoomId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem("callcraft:displayName");

    if (stored) {
      setDisplayName(stored);
    }
  }, []);

  const switchMode = (next: Mode): void => {
    setMode(next);
    setError(null);
  };

  const rememberName = (name: string): void => {
    window.localStorage.setItem("callcraft:displayName", name);
  };

  const goToRoom = (id: string, name: string): void => {
    rememberName(name);
    router.push(`/room/${id}?name=${encodeURIComponent(name)}`);
  };

  const handleCreate = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();

    if (loading) {
      return;
    }

    const name = displayName.trim();

    if (!name) {
      setError("Add a display name so people know who is speaking.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const room = await createRoom(title.trim() || undefined);
      goToRoom(room.id, name);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not create the room. Is the API server running?",
      );
      setLoading(false);
    }
  };

  const handleJoin = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();

    if (loading) {
      return;
    }

    const name = displayName.trim();
    const normalizedId = normalizeRoomId(roomId);

    if (!name) {
      setError("Add a display name so people know who is speaking.");
      return;
    }

    if (!normalizedId) {
      setError("Paste a room ID or invite link to join.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const room = await fetchRoom(normalizedId);

      if (room.status !== "ACTIVE") {
        setError("That room has ended.");
        setLoading(false);
        return;
      }

      goToRoom(room.id, name);
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 404
          ? "Room not found. Check the ID or invite link."
          : "Could not reach the room. Is the API server running?",
      );
      setLoading(false);
    }
  };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Create or join a room"
        className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/25 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "create"}
          onClick={() => switchMode("create")}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
            mode === "create"
              ? "bg-white/10 text-white shadow-sm"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <SparklesIcon className="h-4 w-4" />
          New room
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "join"}
          onClick={() => switchMode("join")}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
            mode === "join"
              ? "bg-white/10 text-white shadow-sm"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <UsersIcon className="h-4 w-4" />
          Join room
        </button>
      </div>

      <form
        onSubmit={mode === "create" ? handleCreate : handleJoin}
        className="mt-6 space-y-4"
      >
        <div>
          <label
            htmlFor="display-name"
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400"
          >
            Display name
          </label>
          <input
            id="display-name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Ada Lovelace"
            maxLength={60}
            autoComplete="name"
            className={INPUT_CLASS}
          />
        </div>

        {mode === "create" ? (
          <div>
            <label
              htmlFor="room-title"
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400"
            >
              Room title{" "}
              <span className="normal-case tracking-normal text-slate-600">
                (optional)
              </span>
            </label>
            <input
              id="room-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Acme website discovery"
              maxLength={120}
              className={INPUT_CLASS}
            />
            <p className="mt-1.5 text-[11px] text-slate-600">
              We&apos;ll generate a short room ID you can share.
            </p>
          </div>
        ) : (
          <div>
            <label
              htmlFor="room-id"
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400"
            >
              Room ID or invite link
            </label>
            <div className="relative">
              <LinkIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
              <input
                id="room-id"
                value={roomId}
                onChange={(event) => setRoomId(event.target.value)}
                placeholder="4f2a9c1b"
                className={`${INPUT_CLASS} pl-10 font-mono`}
              />
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-400/20 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/70 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          ) : (
            <ArrowRightIcon className="h-4 w-4" />
          )}
          {mode === "create" ? "Create voice room" : "Join voice room"}
        </button>
      </form>

      <div className="mt-5 flex items-start gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-3 text-[11px] leading-5 text-slate-500">
        <SparklesIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent-400/70" />
        {mode === "create"
          ? "A starter website spec is created with the room. Toggle the AI listener once you're inside."
          : "Audio only. Your browser will ask for microphone access; video is never requested."}
      </div>
    </div>
  );
}
