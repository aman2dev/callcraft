"use client";

import { memo, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { specMarkdownUrl } from "@/lib/api";
import { cn, copyText, formatUtcTime } from "@/lib/utils";
import {
  CheckIcon,
  CodeIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  MonitorIcon,
  SmartphoneIcon,
  SparklesIcon,
  UndoIcon,
} from "./icons";

export interface DesignRevision {
  html: string;
  title: string;
  changeSummary: string;
  revision: number;
  updatedAt: string;
}

type CanvasTab = "preview" | "code" | "spec";
type ViewportMode = "desktop" | "tablet" | "mobile";

interface DesignCanvasProps {
  roomId: string;
  title: string;
  html: string;
  changeSummary: string;
  revision: number;
  canUndo: boolean;
  onUndo: () => void;
  generating: boolean;
  generatingMessage?: string;
  markdown: string;
  specUpdatedAt: string | null;
  aiActive: boolean;
  onQuickStart?: (prompt: string) => void;
}

const VIEWPORT_WIDTH: Record<ViewportMode, string> = {
  desktop: "w-full",
  tablet: "w-[768px] max-w-full",
  mobile: "w-[390px] max-w-full",
};

export const DesignCanvas = memo(function DesignCanvas({
  roomId,
  title,
  html,
  changeSummary,
  revision,
  canUndo,
  onUndo,
  generating,
  generatingMessage,
  markdown,
  specUpdatedAt,
  aiActive,
  onQuickStart,
}: DesignCanvasProps) {
  const [tab, setTab] = useState<CanvasTab>("preview");
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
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
    const content = tab === "spec" ? markdown : html;
    if (!content) {
      return;
    }

    const ok = await copyText(content);
    if (!ok) {
      return;
    }

    setCopied(true);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadHtml = (): void => {
    if (!html.trim()) {
      return;
    }

    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "callcraft-design";

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-surface-950">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-surface-900/70 px-4 py-2.5 backdrop-blur-xl">
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/30 p-1">
          <button
            type="button"
            onClick={() => setTab("preview")}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition",
              tab === "preview"
                ? "bg-white/10 text-white"
                : "text-slate-400 hover:text-slate-200",
            )}
          >
            <EyeIcon className="h-3.5 w-3.5" />
            Preview
          </button>
          <button
            type="button"
            onClick={() => setTab("code")}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition",
              tab === "code"
                ? "bg-white/10 text-white"
                : "text-slate-400 hover:text-slate-200",
            )}
          >
            <CodeIcon className="h-3.5 w-3.5" />
            HTML
          </button>
          <button
            type="button"
            onClick={() => setTab("spec")}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition",
              tab === "spec"
                ? "bg-white/10 text-white"
                : "text-slate-400 hover:text-slate-200",
            )}
          >
            <FileTextIcon className="h-3.5 w-3.5" />
            Spec
          </button>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          {generating ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-accent-400/30 bg-accent-500/15 px-3 py-1 text-[11px] font-medium text-accent-200">
              <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-accent-300/30 border-t-accent-200" />
              {generatingMessage
                ? `Designing: ${generatingMessage}`
                : "Designing your layout…"}
            </span>
          ) : changeSummary ? (
            <span className="hidden max-w-xs truncate rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[11px] text-slate-300 xl:inline-flex">
              v{revision} · {changeSummary}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {tab === "preview" && (
            <div className="hidden items-center gap-0.5 rounded-lg border border-white/10 bg-black/25 p-0.5 sm:flex">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                title="Desktop viewport"
                className={cn(
                  "rounded-md p-1.5 transition",
                  viewport === "desktop"
                    ? "bg-white/10 text-white"
                    : "text-slate-500 hover:text-slate-300",
                )}
              >
                <MonitorIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport("tablet")}
                title="Tablet viewport (768px)"
                className={cn(
                  "rounded-md px-2 py-1 text-[10px] font-medium transition",
                  viewport === "tablet"
                    ? "bg-white/10 text-white"
                    : "text-slate-500 hover:text-slate-300",
                )}
              >
                768
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                title="Mobile viewport (390px)"
                className={cn(
                  "rounded-md p-1.5 transition",
                  viewport === "mobile"
                    ? "bg-white/10 text-white"
                    : "text-slate-500 hover:text-slate-300",
                )}
              >
                <SmartphoneIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo last design change"
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <UndoIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          {tab !== "preview" && (
            <button
              type="button"
              onClick={handleCopy}
              title={tab === "spec" ? "Copy Markdown" : "Copy HTML"}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              {copied ? (
                <CheckIcon className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <CopyIcon className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {copied ? "Copied" : "Copy"}
              </span>
            </button>
          )}

          {tab === "spec" ? (
            <a
              href={specMarkdownUrl(roomId)}
              target="_blank"
              rel="noreferrer"
              title="Download Markdown spec"
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">.md</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={handleDownloadHtml}
              disabled={!html.trim()}
              title="Download HTML file"
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">.html</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        {tab === "preview" && (
          <div className="flex h-full w-full justify-center overflow-auto bg-[#0b0d14] p-3 pb-24 sm:p-4 sm:pb-24">
            {html.trim() ? (
              <div
                className={cn(
                  "h-full min-h-[480px] overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl transition-all duration-300",
                  VIEWPORT_WIDTH[viewport],
                )}
              >
                <iframe
                  title={`${title} live preview`}
                  srcDoc={html}
                  sandbox="allow-scripts allow-forms"
                  className="h-full w-full border-0 bg-white"
                />
              </div>
            ) : (
              <div className="flex h-full w-full max-w-xl flex-col items-center justify-center px-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-accent-400/25 bg-accent-500/10 text-accent-200">
                  <SparklesIcon className="h-6 w-6" />
                </div>
                <h2 className="mt-5 text-lg font-semibold text-white">
                  Live Design Canvas
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Turn on <strong className="text-slate-200">AI listener</strong>{" "}
                  and describe what you want to build — or click a starter idea
                  below to begin designing live.
                </p>
                {onQuickStart && (
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    {[
                      "Design a modern sneaker e-commerce storefront",
                      "Build a dark SaaS analytics dashboard with KPI cards",
                      "Create a minimal creative agency portfolio",
                    ].map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => onQuickStart(starter)}
                        className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs text-slate-200 transition hover:border-accent-400/40 hover:bg-accent-500/15"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {tab === "code" && (
          <div className="h-full overflow-auto bg-surface-950 p-5 pb-28">
            {html.trim() ? (
              <pre className="overflow-x-auto rounded-2xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-6 text-slate-200">
                <code>{html}</code>
              </pre>
            ) : (
              <p className="text-sm text-slate-500">
                No HTML generated yet. Start the AI listener or send a prompt.
              </p>
            )}
          </div>
        )}

        {tab === "spec" && (
          <div className="h-full overflow-y-auto px-6 py-5 pb-28">
            <div className="mx-auto max-w-3xl">
              <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      aiActive
                        ? "bg-emerald-400 animate-pulse-soft"
                        : "bg-slate-600",
                    )}
                  />
                  {aiActive ? "Agent drafting spec" : "Agent paused"}
                </span>
                <span>
                  {specUpdatedAt
                    ? `Updated ${formatUtcTime(specUpdatedAt)} UTC`
                    : "Starter spec"}
                </span>
              </div>

              {markdown.trim() ? (
                <article className="prose prose-invert prose-sm max-w-none prose-headings:tracking-tight prose-headings:text-white prose-p:text-slate-300 prose-a:text-accent-300 prose-strong:text-white prose-code:rounded prose-code:bg-white/10 prose-code:px-1.5 prose-code:py-0.5 prose-code:text-accent-200 prose-code:before:content-none prose-code:after:content-none prose-blockquote:border-accent-500/50 prose-blockquote:text-slate-400 prose-th:text-slate-200 prose-td:text-slate-300 prose-li:text-slate-300">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {markdown}
                  </ReactMarkdown>
                </article>
              ) : (
                <p className="text-sm text-slate-500">
                  The specification updates automatically as you discuss your
                  idea with the AI.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
});

