"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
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
import { DesignCanvas, type DesignRevision } from "./DesignCanvas";
import { NameGate } from "./NameGate";
import { ParticipantTile } from "./ParticipantTile";
import { RemoteAudio } from "./RemoteAudio";
import {
  CheckIcon,
  CopyIcon,
  EyeIcon,
  SendIcon,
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
  const [mobileCanvasOpen, setMobileCanvasOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const [promptInput, setPromptInput] = useState("");
  const [revisions, setRevisions] = useState<DesignRevision[]>([]);

  const copiedTimerRef = useRef<number | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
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
        if (specResult.value.designHtml?.trim()) {
          setRevisions((prev) =>
            prev.length === 0
              ? [
                  {
                    html: specResult.value.designHtml,
                    title:
                      roomResult.status === "fulfilled"
                        ? roomResult.value.title
                        : "Saved design",
                    changeSummary: "Loaded saved design",
                    revision: 1,
                    updatedAt: specResult.value.updatedAt,
                  },
                ]
              : prev,
          );
        }
      }

      setRoomLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [roomId]);

  useEffect(() => {
    if (!rtc.designUpdate) {
      return;
    }

    const update = rtc.designUpdate;
    setRevisions((previous) => {
      const latest = previous[previous.length - 1];
      if (latest && latest.html === update.html) {
        return previous;
      }
      return [
        ...previous.slice(-19),
        {
          html: update.html,
          title: update.title,
          changeSummary: update.changeSummary,
          revision: previous.length + 1,
          updatedAt: update.updatedAt,
        },
      ];
    });
  }, [rtc.designUpdate]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [rtc.transcripts]);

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

  const toggleMobileCanvas = useCallback((): void => {
    setMobileCanvasOpen((open) => !open);
  }, []);

  const leaveRoom = rtc.leave;

  const handleLeave = useCallback((): void => {
    leaveRoom();
    router.push("/");
  }, [leaveRoom, router]);

  const handlePromptSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed) {
      return;
    }

    rtc.sendTextPrompt(trimmed);
    setPromptInput("");
  };

  const handleUndoDesign = useCallback((): void => {
    if (revisions.length < 2) {
      return;
    }

    const nextHistory = revisions.slice(0, -1);
    const target = nextHistory[nextHistory.length - 1];
    setRevisions(nextHistory);
    rtc.restoreDesign(
      target.html,
      `Reverted to v${target.revision}: ${target.changeSummary}`,
    );
  }, [revisions, rtc]);

  const title = room?.title ?? "Solo Design Studio";
  const markdown =
    rtc.specUpdate?.markdown ?? initialSpec?.markdownContent ?? "";
  const updatedAt =
    rtc.specUpdate?.updatedAt ?? initialSpec?.updatedAt ?? null;
  const currentRevision = revisions[revisions.length - 1] ?? null;
  const currentHtml =
    currentRevision?.html ??
    rtc.designUpdate?.html ??
    initialSpec?.designHtml ??
    "";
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
              <span className="hidden rounded-full border border-accent-400/25 bg-accent-500/10 px-2 py-0.5 text-[10px] font-medium text-accent-200 sm:inline">
                Solo Mode
              </span>
              <span className="hidden rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-500 md:inline">
                {roomId}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Voice + Live iframe designer · {rtc.participants.length} joined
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
            onClick={toggleMobileCanvas}
            title="Toggle design canvas"
            aria-pressed={mobileCanvasOpen}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <EyeIcon className="h-3.5 w-3.5" />
            <span>{mobileCanvasOpen ? "Voice" : "Preview"}</span>
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          className={cn(
            "flex w-full shrink-0 flex-col border-r border-white/10 bg-surface-900/40 lg:w-[360px] xl:w-[390px]",
            mobileCanvasOpen ? "hidden lg:flex" : "flex",
          )}
        >
          <div className="flex-1 space-y-3 overflow-y-auto p-4 pb-2">
            <AgentCard
              active={rtc.aiListenerActive}
              speaking={rtc.agentSpeaking}
            />

            <ParticipantTile
              participant={
                selfParticipant
                  ? { ...selfParticipant, muted: rtc.isMuted }
                  : localPlaceholder
              }
              level={micLevel}
              isSelf
            />

            {rtc.participants
              .filter(
                (participant) =>
                  participant.socketId !== rtc.selfSocketId,
              )
              .map((participant) => (
                <ParticipantTile
                  key={participant.socketId}
                  participant={participant}
                  level={rtc.audioLevels[participant.socketId] ?? 0}
                  isSelf={false}
                />
              ))}

            {!mic.isReady && (
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-xs text-slate-400">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-500/30 border-t-accent-400" />
                Requesting microphone access…
              </div>
            )}

            {mic.error && (
              <div
                role="status"
                className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-5 text-amber-200"
              >
                {mic.error}
              </div>
            )}

            <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
              <div className="mb-2 flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
                <span>Live conversation</span>
                <span className="flex items-center gap-1">
                  <UsersIcon className="h-3 w-3" />
                  {rtc.aiListenerActive ? "Active" : "Paused"}
                </span>
              </div>

              <div className="max-h-48 space-y-2 overflow-y-auto pr-1 text-xs">
                {rtc.transcripts.length === 0 ? (
                  <p className="leading-5 text-slate-500">
                    Click <strong className="text-slate-300">AI listener</strong>{" "}
                    below and describe your app — or type a prompt directly.
                  </p>
                ) : (
                  rtc.transcripts.map((entry, idx) => (
                    <div
                      key={`${entry.speaker}-${idx}`}
                      className={cn(
                        "rounded-xl px-3 py-2 leading-5",
                        entry.speaker === "ai"
                          ? "border border-accent-500/20 bg-accent-500/10 text-slate-200"
                          : "bg-white/[0.05] text-slate-300",
                      )}
                    >
                      <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {entry.speaker === "ai" ? "AI" : "You"}:
                      </span>
                      {entry.text}
                    </div>
                  ))
                )}
                <div ref={transcriptEndRef} />
              </div>
            </div>
          </div>

          <form
            onSubmit={handlePromptSubmit}
            className="border-t border-white/10 bg-surface-900/70 p-3 pb-24 lg:pb-24"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={promptInput}
                onChange={(event) => setPromptInput(event.target.value)}
                disabled={rtc.connectionState !== "connected"}
                placeholder="Type a tweak (e.g. 'Add pricing table')"
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none transition focus:border-accent-400/50 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={
                  rtc.connectionState !== "connected" || !promptInput.trim()
                }
                aria-label="Send design prompt"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-500 text-white transition hover:bg-accent-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <SendIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </aside>

        <div
          className={cn(
            "min-h-0 min-w-0 flex-1",
            mobileCanvasOpen ? "flex" : "hidden lg:flex",
          )}
        >
          <DesignCanvas
            roomId={roomId}
            title={currentRevision?.title ?? title}
            html={currentHtml}
            changeSummary={currentRevision?.changeSummary ?? ""}
            revision={currentRevision?.revision ?? 0}
            canUndo={revisions.length > 1}
            onUndo={handleUndoDesign}
            generating={rtc.designStatus.generating}
            generatingMessage={rtc.designStatus.message}
            markdown={markdown}
            specUpdatedAt={updatedAt}
            aiActive={rtc.aiListenerActive}
            onQuickStart={(starter) => {
              rtc.sendTextPrompt(starter);
            }}
          />
        </div>
      </div>

      <ControlBar
        muted={rtc.isMuted}
        onToggleMute={rtc.toggleMute}
        aiActive={rtc.aiListenerActive}
        onToggleAi={rtc.toggleAiListener}
        aiDisabled={rtc.connectionState !== "connected"}
        specOpen={mobileCanvasOpen}
        onToggleSpec={toggleMobileCanvas}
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
