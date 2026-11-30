import { cn } from "@/lib/utils";
import { BotIcon, SparklesIcon } from "./icons";

interface AgentCardProps {
  active: boolean;
  speaking: boolean;
}

const EQUALIZER_BARS = [
  "animate-equalizer-1",
  "animate-equalizer-2",
  "animate-equalizer-3",
  "animate-equalizer-4",
  "animate-equalizer-2",
];

export function AgentCard({ active, speaking }: AgentCardProps) {
  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-gradient-to-br from-accent-500/80 via-fuchsia-500/30 to-cyan-400/60 p-[1px]">
      <div className="relative flex h-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[15px] bg-surface-900/95 px-4">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(139,92,246,0.2),transparent_58%)]" />

        <div className="relative">
          {active && (
            <span className="absolute inset-0 animate-ping rounded-full bg-accent-500/15" />
          )}
          <div
            className={cn(
              "relative flex h-16 w-16 items-center justify-center rounded-full border bg-gradient-to-br from-accent-500/25 to-cyan-400/10 text-accent-200 transition-all duration-200",
              speaking
                ? "border-accent-300/70 shadow-glow"
                : "border-white/10",
            )}
          >
            <BotIcon className="h-7 w-7" />
            <SparklesIcon className="absolute -right-1 -top-1 h-3.5 w-3.5 text-cyan-300/80" />
          </div>
        </div>

        <div className="relative text-center">
          <p className="text-sm font-semibold text-white">FDE AI Agent</p>
          <p className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">
            Forward-deployed engineer
          </p>
        </div>

        <div className="relative flex items-center gap-2 rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              speaking
                ? "bg-emerald-400"
                : active
                  ? "bg-accent-400 animate-pulse-soft"
                  : "bg-slate-600",
            )}
          />
          {speaking
            ? "Speaking"
            : active
              ? "Listening to the room"
              : "Listener paused"}
        </div>

        <div className="relative flex h-5 items-end gap-1">
          {EQUALIZER_BARS.map((animation, index) => (
            <span
              key={index}
              className={cn(
                "w-1 origin-bottom rounded-full bg-accent-400/80",
                active ? animation : "opacity-30",
              )}
              style={{
                height: `${8 + (index % 3) * 4}px`,
                animationDelay: `${index * 90}ms`,
                opacity: speaking ? 1 : active ? 0.45 : 0.2,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
