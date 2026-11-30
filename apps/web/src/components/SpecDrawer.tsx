"use client";

import { memo, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { specMarkdownUrl } from "@/lib/api";
import { cn, copyText, formatUtcTime } from "@/lib/utils";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  SparklesIcon,
  XIcon,
} from "./icons";

interface SpecDrawerProps {
  open: boolean;
  onClose: () => void;
  roomId: string;
  markdown: string;
  updatedAt: string | null;
  aiActive: boolean;
}

export const SpecDrawer = memo(function SpecDrawer({
  open,
  onClose,
  roomId,
  markdown,
  updatedAt,
  aiActive,
}: SpecDrawerProps) {
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async (): Promise<void> => {
    const success = await copyText(markdown);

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

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity duration-300 md:hidden",
          open
            ? "opacity-100"
            : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-hidden={!open}
        className={cn(
          "fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-white/10 bg-surface-900 shadow-2xl transition-transform duration-300 ease-out",
          "md:static md:z-auto md:h-full md:max-w-none md:translate-x-0 md:shadow-none md:transition-[width]",
          open
            ? "translate-x-0 md:w-[420px]"
            : "translate-x-full md:w-0 md:overflow-hidden md:border-l-0",
        )}
      >
        <div className="flex h-full w-full min-w-0 flex-col md:w-[420px]">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-accent-200">
                <FileTextIcon className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-white">
                  Live specification
                </h2>
                <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-slate-500">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      aiActive
                        ? "bg-emerald-400 animate-pulse-soft"
                        : "bg-slate-600",
                    )}
                  />
                  {aiActive ? "Agent drafting" : "Agent paused"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <a
                href={specMarkdownUrl(roomId)}
                target="_blank"
                rel="noreferrer"
                title="Open Markdown"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60"
              >
                <DownloadIcon className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={handleCopy}
                title="Copy Markdown"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60"
              >
                {copied ? (
                  <CheckIcon className="h-4 w-4 text-emerald-400" />
                ) : (
                  <CopyIcon className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Close spec"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5">
            {markdown ? (
              <article className="prose prose-sm prose-invert max-w-none prose-headings:font-semibold prose-headings:text-slate-100 prose-h1:mb-3 prose-h1:text-2xl prose-h2:mb-2 prose-h2:mt-7 prose-h2:text-[11px] prose-h2:uppercase prose-h2:tracking-[0.16em] prose-h2:text-slate-400 prose-h3:mt-5 prose-h3:text-sm prose-p:text-[13px] prose-p:leading-6 prose-p:text-slate-300 prose-li:text-[13px] prose-li:leading-6 prose-li:text-slate-300 prose-strong:text-white prose-table:text-xs prose-th:text-slate-400 prose-td:text-slate-300 prose-hr:border-white/10 prose-blockquote:border-l-accent-500/50 prose-blockquote:text-[12px] prose-blockquote:text-slate-400 prose-code:rounded prose-code:bg-white/10 prose-code:px-1 prose-code:py-0.5 prose-code:text-[12px] prose-code:text-accent-200 prose-code:before:content-none prose-code:after:content-none prose-a:text-accent-300">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {markdown}
                </ReactMarkdown>
              </article>
            ) : (
              <div className="space-y-3">
                <div className="h-7 w-2/3 animate-pulse rounded-lg bg-white/10" />
                <div className="h-3 w-full animate-pulse rounded bg-white/5" />
                <div className="h-3 w-11/12 animate-pulse rounded bg-white/5" />
                <div className="h-3 w-4/5 animate-pulse rounded bg-white/5" />
                <div className="mt-8 h-3 w-1/3 animate-pulse rounded bg-white/10" />
                <div className="h-3 w-full animate-pulse rounded bg-white/5" />
                <div className="h-3 w-10/12 animate-pulse rounded bg-white/5" />
                <div className="mt-8 flex items-center gap-2 text-xs text-slate-500">
                  <SparklesIcon className="h-4 w-4 animate-pulse-soft text-accent-400" />
                  Waiting for the first insight…
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/10 px-5 py-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  aiActive ? "bg-emerald-400" : "bg-slate-600",
                )}
              />
              {aiActive ? "Agent is listening" : "Listener paused"}
            </span>
            <span>
              {updatedAt
                ? `Updated ${formatUtcTime(updatedAt)} UTC`
                : "Not saved yet"}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
});
