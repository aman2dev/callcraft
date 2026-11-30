import Link from "next/link";
import { cn } from "@/lib/utils";
import { HeadphonesIcon } from "./icons";

interface BrandProps {
  compact?: boolean;
  className?: string;
}

export function Brand({ compact = false, className }: BrandProps) {
  return (
    <Link
      href="/"
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60",
        className,
      )}
    >
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500 via-violet-500 to-cyan-400 text-white shadow-glow">
        <HeadphonesIcon className="h-5 w-5" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-semibold tracking-tight text-white">
          CallCraft
        </span>
        {!compact && (
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.2em] text-slate-500">
            Voice × AI FDE
          </span>
        )}
      </span>
    </Link>
  );
}
