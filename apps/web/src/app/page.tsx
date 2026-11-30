import { Brand } from "@/components/Brand";
import { LobbyForm } from "@/components/LobbyForm";
import {
  BotIcon,
  FileTextIcon,
  HeadphonesIcon,
  ShieldIcon,
  SparklesIcon,
} from "@/components/icons";

const FEATURES = [
  {
    icon: HeadphonesIcon,
    title: "Real-time voice",
    text: "Peer-to-peer audio over WebRTC with a Socket.io signaling mesh.",
  },
  {
    icon: BotIcon,
    title: "FDE AI agent",
    text: "A forward-deployed engineer listens in and turns decisions into requirements.",
  },
  {
    icon: FileTextIcon,
    title: "Live spec",
    text: "A Markdown website spec drafts itself beside the call and saves to Postgres.",
  },
];

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-60" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 lg:px-8">
        <header className="flex items-center justify-between gap-4">
          <Brand />
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] text-slate-400">
            <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-emerald-400" />
            Audio-only rooms
          </div>
        </header>

        <div className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:py-16">
          <section className="animate-slide-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent-500/20 bg-accent-500/10 px-3 py-1.5 text-[11px] font-medium text-accent-200">
              <SparklesIcon className="h-3.5 w-3.5" />
              Voice-first website discovery
            </div>

            <h1 className="mt-5 max-w-xl text-4xl font-semibold tracking-tight text-white text-balance sm:text-5xl lg:text-[3.4rem] lg:leading-[1.05]">
              Talk it through.{" "}
              <span className="bg-gradient-to-r from-accent-300 via-violet-300 to-cyan-300 bg-clip-text text-transparent">
                Watch the spec write itself.
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-7 text-slate-400">
              CallCraft is an audio-only meeting room with an AI
              forward-deployed engineer. Bring your team, describe the site,
              and leave with a live Markdown specification instead of
              scattered notes.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/10 bg-white/[0.02] p-4"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-accent-200">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h2 className="mt-3 text-xs font-semibold text-white">
                    {title}
                  </h2>
                  <p className="mt-1 text-[11px] leading-5 text-slate-500">
                    {text}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <ShieldIcon className="h-3.5 w-3.5" />
                No video, ever
              </span>
              <span className="flex items-center gap-1.5">
                <HeadphonesIcon className="h-3.5 w-3.5" />
                16 kHz PCM AI bridge
              </span>
              <span className="flex items-center gap-1.5">
                <FileTextIcon className="h-3.5 w-3.5" />
                Markdown + JSON spec
              </span>
            </div>
          </section>

          <section className="animate-slide-up lg:pl-4">
            <div className="rounded-3xl bg-gradient-to-br from-accent-500/30 via-white/10 to-cyan-400/20 p-[1px] shadow-panel">
              <div className="rounded-[23px] bg-surface-900/90 p-6 backdrop-blur-xl sm:p-7">
                <div className="mb-5">
                  <h2 className="text-lg font-semibold text-white">
                    Start a conversation
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Create a room or join with an invite.
                  </p>
                </div>
                <LobbyForm />
              </div>
            </div>
          </section>
        </div>

        <footer className="flex flex-col gap-2 border-t border-white/5 py-5 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <span>
            CallCraft · Real-time voice rooms for human + AI teams
          </span>
          <span className="font-mono">
            Next.js · Socket.io · WebRTC · Prisma
          </span>
        </footer>
      </div>
    </main>
  );
}
