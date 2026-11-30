"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Brand } from "./Brand";
import {
  ArrowRightIcon,
  HeadphonesIcon,
  ShieldIcon,
  UsersIcon,
} from "./icons";

interface NameGateProps {
  roomId: string;
  title: string;
  initialName: string;
  onJoin: (name: string) => void;
}

const INPUT_CLASS =
  "w-full rounded-xl border border-white/10 bg-black/25 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-accent-400/50 focus:ring-2 focus:ring-accent-500/20";

export function NameGate({
  roomId,
  title,
  initialName,
  onJoin,
}: NameGateProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = name.trim();

    if (!trimmed) {
      setError("Enter a display name to join the room.");
      return;
    }

    onJoin(trimmed);
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-10">
      <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-70" />

      <div className="relative w-full max-w-md animate-slide-up">
        <div className="mb-6 flex justify-center">
          <Brand />
        </div>

        <div className="rounded-3xl border border-white/10 bg-surface-900/80 p-7 shadow-panel backdrop-blur-xl">
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-accent-300">
            You&apos;re invited to
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white text-balance">
            {title}
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-500">
            Room {roomId}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="gate-name"
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400"
              >
                Display name
              </label>
              <input
                id="gate-name"
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                onFocus={() => setError(null)}
                placeholder="Ada Lovelace"
                maxLength={60}
                autoComplete="name"
                className={INPUT_CLASS}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-400/20 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent-500 to-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/70"
            >
              Join voice room
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] text-slate-400">
              <HeadphonesIcon className="h-3 w-3" />
              Audio only
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] text-slate-400">
              <ShieldIcon className="h-3 w-3" />
              Peer-to-peer voice
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] text-slate-400">
              <UsersIcon className="h-3 w-3" />
              AI FDE included
            </span>
          </div>
        </div>

        <p className="mt-5 text-center text-[11px] text-slate-600">
          <Link
            href="/"
            className="transition hover:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60"
          >
            ← Back to lobby
          </Link>
        </p>
      </div>
    </main>
  );
}
