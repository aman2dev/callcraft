"use client";

import { cn } from "@/lib/utils";
import {
  BotIcon,
  FileTextIcon,
  MicIcon,
  MicOffIcon,
  PhoneOffIcon,
} from "./icons";

interface ControlBarProps {
  muted: boolean;
  onToggleMute: () => void;
  aiActive: boolean;
  onToggleAi: () => void;
  aiDisabled?: boolean;
  specOpen: boolean;
  onToggleSpec: () => void;
  onLeave: () => void;
}

interface ControlButtonProps {
  label: string;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  pressed?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  activeClassName: string;
}

function ControlButton({
  label,
  active = false,
  danger = false,
  disabled = false,
  pressed,
  onClick,
  children,
  activeClassName,
}: ControlButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      title={label}
      className={cn(
        "group flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium text-slate-300 transition-all duration-150",
        "hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60",
        active && activeClassName,
        danger &&
          "bg-red-500/15 text-red-300 hover:bg-red-500/25 hover:text-red-200",
        disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
      )}
    >
      {children}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

export function ControlBar({
  muted,
  onToggleMute,
  aiActive,
  onToggleAi,
  aiDisabled = false,
  specOpen,
  onToggleSpec,
  onLeave,
}: ControlBarProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-5">
      <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-white/10 bg-surface-900/85 p-1.5 shadow-panel backdrop-blur-xl">
        <ControlButton
          label={muted ? "Unmute" : "Mute"}
          active={muted}
          activeClassName="bg-red-500/15 text-red-300 hover:bg-red-500/25"
          onClick={onToggleMute}
          pressed={muted}
          danger={muted}
        >
          {muted ? (
            <MicOffIcon className="h-[18px] w-[18px]" />
          ) : (
            <MicIcon className="h-[18px] w-[18px]" />
          )}
        </ControlButton>

        <ControlButton
          label={aiActive ? "Pause AI" : "AI listener"}
          active={aiActive}
          activeClassName="bg-accent-500/20 text-accent-200 hover:bg-accent-500/30"
          onClick={onToggleAi}
          disabled={aiDisabled}
          pressed={aiActive}
        >
          <BotIcon className="h-[18px] w-[18px]" />
        </ControlButton>

        <ControlButton
          label={specOpen ? "Voice view" : "Design canvas"}
          active={specOpen}
          activeClassName="bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
          onClick={onToggleSpec}
          pressed={specOpen}
        >
          <FileTextIcon className="h-[18px] w-[18px]" />
        </ControlButton>

        <span className="mx-1 h-8 w-px bg-white/10" aria-hidden="true" />

        <ControlButton
          label="Leave"
          danger
          onClick={onLeave}
          activeClassName=""
        >
          <PhoneOffIcon className="h-[18px] w-[18px]" />
        </ControlButton>
      </div>
    </div>
  );
}
