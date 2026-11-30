"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ParticipantSummary,
  RoomDetail,
  SpecDocumentPayload,
} from "@callcraft/shared";
import { fetchRoom, fetchSpec } from "@/lib/api";
import { useAudioStream } from "@/hooks/useAudioStream";
import {
  useWebRTC,
  type ConnectionState,
} from "@/hooks/useWebRTC";
import { cn, copyText } from "@/lib/utils";
import { AgentCard } from "./AgentCard";
import { Brand } from "./Brand";
import { ControlBar } from "./ControlBar";
import { NameGate } from "./NameGate";
import { ParticipantTile } from "./ParticipantTile";
import { RemoteAudio } from "./RemoteAudio";
import { SpecDrawer } from "./SpecDrawer";
import {
  CheckIcon,
  CopyIcon,
  FileTextIcon,
  UsersIcon,
  XIcon,
} from "./icons";

interface RoomClientProps {
  roomId: string;
  initialDisplayName: string;
}

const CONNECTION_META: Record<
  ConnectionState,
  { label: string; dot: string }
> = {
  idle: { label: "Idle", dot: "bg-slate-500" },
  connecting: { label: "Connecting", dot: "bg-amber-400 animate-pulse-soft" },
  connected: { label: "Connected", dot: "bg-emerald-400" },
  reconnecting: {
    label: "Reconnecting",
    dot: "bg-amber-400 animate-pulse-soft",
  },
  error: { label: "Offline", dot: "bg-red-400" },
};

function ConnectionPill({ state }: { state: ConnectionState }) {
  const meta = CONNECTION_META[state];

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-slate-300">
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

export function RoomClient({
  roomId,
  initialDisplayName,
}: RoomClientProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(
    initialDisplayName.trim(),
  );
  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [roomLoading, setRoomLoading] = useState(true);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [initialSpec, setInitialSpec] =
    useState<SpecDocumentPayload | null>(null);
  const [specOpen, setSpecOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dismissedError, setDismissedError] = useState<string | null>(null);

  const copiedTimerRef = useRef<number | null>(null);
  const pcmSinkRef = useRef<
    ((data: ArrayBuffer, sequence: number) => void) | null
  >(null);

  const mic = useAudioStream({
    enabled: Boolean(displayName),
    onPcmChunk: (chunk, sequence) => {
      pcmSinkRef.current?.(chunk, sequence);
    },
  });

  const rtc = useWebRTC({
    roomId,
    displayName,
    enabled: Boolean(displayName),
    mediaReady: mic.isReady,
    localStream: mic.stream,
  });

  useEffect(() => {
    pcmSinkRef.current = rtc.sendAudioChunk;
  }, [rtc.sendAudioChunk]);

  useEffect(() => {
    let cancelled = false;
    setRoomLoading(true);
    setRoomError(null);

    void Promise.allSettled([
      fetchRoom(roomId),
      fetchSpec(roomId),
    ]).then(([roomResult, specResult]) => {
      if (cancelled) {
        return;
      }

      if (roomResult.status === "fulfilled") {
        setRoom(roomResult.value);
      } else {
        setRoomError(
          roomResult.reason instanceof Error
            ? roomResult.reason.message
            : "Room not found.",
        );
      }

      if (specResult.status === "fulfilled") {
        setInitialSpec(specResult.value);
      }

      setRoomLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [roomId]);

  useEffect(() => {
    if (displayName) {
      return;
    }

    const stored = window.localStorage.getItem("callcraft:displayName");

    if (stored) {
      setDisplayName(stored);
    }
  }, [displayName]);

  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      setSpecOpen(true);
    }
  }, []);

  useEffect(() => {
    setDismissedError(null);
  }, [rtc.error]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const handleJoin = (name: string): void => {
    window.localStorage.setItem("callcraft:displayName", name);
    setDisplayName(name);
  };

  const handleCopy = async (): Promise<void> => {
    const url = `${window.location.origin}/room/${roomId}`;
    const success = await copyText(url);

    if (!success) {
      return;
    }

    setCopied(true);

    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }

    copiedTimerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 1800);
  };

  const closeSpec = useCallback((): void => {
    setSpecOpen(false);
  }, []);

  const toggleSpec = useCallback((): void => {
    setSpecOpen((open) => !open);
  }, []);

  const leaveRoom = rtc.leave;

  const handleLeave = useCallback((): void => {
    leaveRoom();
    router.push("/");
  }, [leaveRoom, router]);

  const title = room?.title ?? "Voice room";
  const markdown =
    rtc.specUpdate?.markdown ?? initialSpec?.markdownContent ?? "";
  const updatedAt =
    rtc.specUpdate?.updatedAt ?? initialSpec?.updatedAt ?? null;
  const micLevel = rtc.isMuted ? 0 : mic.level;
  const selfParticipant = rtc.participants.find(
    (participant) => participant.socketId === rtc.selfSocketId,
  );

  if (!roomLoading && roomError) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-10">
        <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-60" />
        <div className="relative w-full max-w-md rounded-3xl border border-white/10 bg-surface-900/80 p-7 text-center shadow-panel backdrop-blur-xl">
          <div className="flex justify-center">
            <Brand />
          </div>
          <h1 className="mt-7 text-xl font-semibold text-white">
            Room unavailable
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            {roomError}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60"
          >
            Back to lobby
          </Link>
        </div>
      </main>
    );
  }

  if (!displayName) {
    return (
      <NameGate
        roomId={roomId}
        title={title}
        initialName={initialDisplayName}
        onJoin={handleJoin}
      />
    );
  }

  const localPlaceholder: ParticipantSummary = {
    id: "local-preview",
    socketId: "local-preview",
    name: displayName,
    role: "human",
    muted: rtc.isMuted,
    joinedAt: "",
  };

  return (
    <main className="relative flex h-[100dvh] flex-col overflow-hidden bg-surface-950">
      <header className="relative z-20 flex shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-surface-950/70 px-4 py-3 backdrop-blur-xl lg:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Brand compact />
          <span className="hidden h-6 w-px bg-white/10 sm:block" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-medium text-white">
                {title}
              </h1>
              <span className="hidden rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-500 sm:inline">
                {roomId}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Audio-only room · {rtc.participants.length} joined
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ConnectionPill state={rtc.connectionState} />
          <button
            type="button"
            onClick={handleCopy}
            title="Copy invite link"
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60"
          >
            {copied ? (
              <CheckIcon className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <CopyIcon className="h-3.5 w-3.5" />
            )}
            <span className="hidden lg:inline">
              {copied ? "Copied" : "Invite"}
            </span>
          </button>
          <button
            type="button"
            onClick={toggleSpec}
            title="Toggle live spec"
            aria-pressed={specOpen}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60 md:hidden"
          >
            <FileTextIcon className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-4 pb-32 pt-5 lg:px-6">
            <div className="mx-auto max-w-5xl">
              <div className="mb-4 flex items-end justify-between gap-4">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">
                    Live room
                  </p>
                  <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">
                    {rtc.participants.length > 1
                      ? "The conversation is live"
                      : "Waiting for the room to fill"}
                  </h2>
                </div>
                <div className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] text-slate-400 sm:flex">
                  <UsersIcon className="h-3.5 w-3.5" />
                  {rtc.participants.length} in the room
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <AgentCard
                  active={rtc.aiListenerActive}
                  speaking={rtc.agentSpeaking}
                />

                {selfParticipant ? (
                  <ParticipantTile
                    participant={{
                      ...selfParticipant,
                      muted: rtc.isMuted,
                    }}
                    level={micLevel}
                    isSelf
                  />
                ) : (
                  <ParticipantTile
                    participant={localPlaceholder}
                    level={micLevel}
                    isSelf
                  />
                )}

                {rtc.participants
                  .filter(
                    (participant) =>
                      participant.socketId !== rtc.selfSocketId,
                  )
                  .map((participant) => (
                    <ParticipantTile
                      key={participant.socketId}
                      participant={participant}
                      level={
                        rtc.audioLevels[participant.socketId] ?? 0
                      }
                      isSelf={false}
                    />
                  ))}
              </div>

              <div className="mt-4 flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      rtc.connectionState === "connected"
                        ? "bg-emerald-400"
                        : "bg-amber-400 animate-pulse-soft",
                    )}
                  />
                  {rtc.connectionState === "connected"
                    ? "Voice is connected. The AI agent is one toggle away."
                    : "Preparing your audio connection…"}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 self-start font-medium text-accent-300 transition hover:text-accent-200 sm:self-auto"
                >
                  {copied ? (
                    <CheckIcon className="h-3.5 w-3.5" />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Invite link copied" : "Copy invite link"}
                </button>
              </div>

              {!mic.isReady && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-slate-400">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-500/30 border-t-accent-400" />
                  Requesting microphone access…
                </div>
              )}

              {mic.error && (
                <div
                  role="status"
                  className="mt-3 rounded-xl border border-amber-400/20 bg-amber-500/10 px-4 py-3 text-xs leading-5 text-amber-200"
                >
                  {mic.error}
                </div>
              )}
            </div>
          </div>
        </section>

        <SpecDrawer
          open={specOpen}
          onClose={closeSpec}
          roomId={roomId}
          markdown={markdown}
          updatedAt={updatedAt}
          aiActive={rtc.aiListenerActive}
        />
      </div>

      <ControlBar
        muted={rtc.isMuted}
        onToggleMute={rtc.toggleMute}
        aiActive={rtc.aiListenerActive}
        onToggleAi={rtc.toggleAiListener}
        aiDisabled={rtc.connectionState !== "connected"}
        specOpen={specOpen}
        onToggleSpec={toggleSpec}
        onLeave={handleLeave}
      />

      {rtc.error && rtc.error !== dismissedError && (
        <div
          role="alert"
          className="fixed right-4 top-20 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-red-400/20 bg-surface-800/95 p-3.5 text-xs leading-5 text-red-200 shadow-panel backdrop-blur"
        >
          <span className="flex-1">{rtc.error}</span>
          <button
            type="button"
            onClick={() => setDismissedError(rtc.error)}
            className="text-red-300/70 transition hover:text-red-100"
            aria-label="Dismiss error"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {Object.entries(rtc.remoteStreams).map(([socketId, stream]) => (
        <RemoteAudio key={socketId} stream={stream} />
      ))}
    </main>
  );
}
