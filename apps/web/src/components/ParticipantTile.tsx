import type { ParticipantSummary } from "@callcraft/shared";
import { cn, initials } from "@/lib/utils";
import { MicIcon, MicOffIcon } from "./icons";

interface ParticipantTileProps {
  participant: ParticipantSummary;
  level: number;
  isSelf: boolean;
}

export function ParticipantTile({
  participant,
  level,
  isSelf,
}: ParticipantTileProps) {
  const speaking = level > 0.08;
  const glowStrength = Math.min(1, 0.45 + level * 0.55);

  return (
    <div
      className={cn(
        "group relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-surface-800 via-surface-850 to-surface-900 transition-all duration-150",
        speaking && "border-accent-400/50",
      )}
      style={
        speaking
          ? {
              boxShadow: `0 0 0 2px rgba(139, 92, 246, ${glowStrength}), 0 0 42px rgba(139, 92, 246, ${level * 0.4})`,
            }
          : undefined
      }
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_15%,rgba(148,163,184,0.08),transparent_60%)]" />

      <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-2 py-1 text-[10px] font-medium text-slate-300 backdrop-blur">
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            speaking
              ? "bg-emerald-400 animate-pulse-soft"
              : "bg-slate-600",
          )}
        />
        {speaking ? "Speaking" : "Connected"}
      </div>

      <div className="relative flex h-full flex-col items-center justify-center gap-3 px-4">
        <div
          className={cn(
            "flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-800 text-lg font-semibold text-slate-200 ring-1 ring-white/10 transition-all duration-150",
            speaking && "ring-2 ring-accent-400/60",
          )}
        >
          {initials(participant.name)}
        </div>

        <div className="max-w-full text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-medium text-white">
            <span className="truncate">{participant.name}</span>
            {isSelf && (
              <span className="rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-slate-400">
                You
              </span>
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {speaking ? "Active speaker" : "Listening"}
          </p>
        </div>
      </div>

      {speaking && (
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-gradient-to-r from-transparent via-accent-400 to-transparent" />
      )}

      <div
        className={cn(
          "absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur",
          participant.muted
            ? "border-red-400/20 bg-red-500/10 text-red-300"
            : "border-white/10 bg-black/35 text-slate-300",
        )}
        title={participant.muted ? "Microphone muted" : "Microphone live"}
      >
        {participant.muted ? (
          <MicOffIcon className="h-4 w-4" />
        ) : (
          <MicIcon className="h-4 w-4" />
        )}
      </div>
    </div>
  );
}
