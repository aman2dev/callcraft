import { EventEmitter } from "node:events";
import {
  PCM_OUTPUT_SAMPLE_RATE,
  createEmptyWebsiteSpec,
  renderSpecMarkdown,
  type AiAudioChunkMessage,
  type AudioChunkMessage,
  type SpecUpdatePayload,
  type WebsiteSpec,
} from "@callcraft/shared";

export interface GeminiLiveBridgeOptions {
  roomId: string;
  projectName: string;
  apiKey?: string;
  model?: string;
  mockMode?: boolean;
}

export interface GeminiLiveBridgeEvents {
  audio: (chunk: AiAudioChunkMessage) => void;
  spec: (payload: SpecUpdatePayload) => void;
  status: (status: "listening" | "paused" | "error") => void;
  error: (error: Error) => void;
}

type Listener<K extends keyof GeminiLiveBridgeEvents> =
  GeminiLiveBridgeEvents[K];

const MOCK_UPDATE_INTERVAL_MS = 8_000;

/**
 * Bridge between a room's 16 kHz PCM microphone stream and the AI agent.
 *
 * The public surface is intentionally shaped like a Gemini Live session:
 *  - `pushAudio` accepts 16 kHz mono PCM16 chunks from the browser
 *  - `audio` events carry 24 kHz mono PCM16 responses for playback
 *  - `spec` events carry the Markdown + structured website spec
 *
 * In mock mode a deterministic script advances the spec so the whole
 * pipeline (audio -> agent -> Markdown -> database -> UI) can be demoed
 * without an API key. Swap the TODO block in `pushAudio`/`start` for a real
 * Gemini Live session when credentials are available.
 */
export class GeminiLiveBridge {
  private readonly emitter = new EventEmitter();
  private readonly roomId: string;
  private readonly projectName: string;
  private readonly apiKey?: string;
  private readonly model: string;
  private readonly mockMode: boolean;

  private spec: WebsiteSpec;
  private active = false;
  private phase = 0;
  private timer: NodeJS.Timeout | null = null;
  private audioSequence = 0;
  private audioChunksReceived = 0;
  private lastAudioAt = 0;

  constructor(options: GeminiLiveBridgeOptions) {
    this.roomId = options.roomId;
    this.projectName = options.projectName;
    this.apiKey = options.apiKey;
    this.model = options.model ?? "gemini-2.0-flash-live-001";
    this.mockMode = options.mockMode ?? true;
    this.spec = createEmptyWebsiteSpec(options.projectName);
  }

  get isActive(): boolean {
    return this.active;
  }

  get stats(): { audioChunksReceived: number; lastAudioAt: number } {
    return {
      audioChunksReceived: this.audioChunksReceived,
      lastAudioAt: this.lastAudioAt,
    };
  }

  on<K extends keyof GeminiLiveBridgeEvents>(
    event: K,
    listener: Listener<K>,
  ): this {
    this.emitter.on(event, listener as (...args: unknown[]) => void);
    return this;
  }

  start(): void {
    if (this.active) {
      return;
    }

    this.active = true;
    this.emit("status", "listening");

    if (!this.mockMode) {
      // TODO(gemini-live): open a real Live API session here, e.g.
      // const session = await client.live.connect({ model: this.model, ... });
      // Forward `pushAudio` chunks to `session.sendRealtimeInput(...)` and
      // translate model audio + tool calls into `audio` / `spec` events.
      this.emit(
        "error",
        new Error(
          "Real Gemini Live mode is not implemented yet. Set AI_MOCK_MODE=true.",
        ),
      );
      return;
    }

    this.timer = setInterval(() => this.tick(), MOCK_UPDATE_INTERVAL_MS);
    this.timer.unref?.();
    this.tick();
  }

  pause(): void {
    if (!this.active) {
      return;
    }

    this.active = false;
    this.clearTimer();
    this.emit("status", "paused");
  }

  close(): void {
    this.pause();
    this.emitter.removeAllListeners();
  }

  pushAudio(chunk: AudioChunkMessage): void {
    if (!this.active) {
      return;
    }

    this.audioChunksReceived += 1;
    this.lastAudioAt = Date.now();

    if (!this.mockMode) {
      // TODO(gemini-live): send this 16 kHz PCM16 chunk to the live session:
      // session.sendRealtimeInput({ audio: { data: base64(chunk.data),
      //   mimeType: "audio/pcm;rate=16000" } });
      void chunk;
      return;
    }

    // Mock mode only counts audio so the UI can show a live agent. The spec
    // advances on a timer to keep the demo deterministic.
  }

  private tick(): void {
    if (!this.active || this.phase > 3) {
      this.clearTimer();
      return;
    }

    this.advanceSpec(this.phase);
    this.phase += 1;
    this.publishSpec();
    this.emitResponseTone();

    if (this.phase > 3) {
      this.clearTimer();
    }
  }

  private advanceSpec(phase: number): void {
    switch (phase) {
      case 0:
        this.spec.summary = `${this.projectName} is a voice-first website project shaped live with a forward-deployed AI engineer. The site should turn a short discovery call into a clear, buildable web experience.`;
        this.spec.goals = [
          "Explain the product in under 10 seconds",
          "Capture qualified leads without a long form",
          "Give every visitor one obvious next action",
        ];
        break;
      case 1:
        this.spec.pages = [
          {
            name: "Home",
            path: "/",
            description:
              "Hero, social proof, product story, and a primary call to action.",
            sections: ["Hero", "How it works", "Testimonials", "CTA"],
          },
          {
            name: "Features",
            path: "/features",
            description: "A deeper look at the core workflows.",
            sections: ["Voice rooms", "Live spec drafting", "Integrations"],
          },
          {
            name: "Pricing",
            path: "/pricing",
            description: "Simple plans with a team option.",
            sections: ["Plan comparison", "FAQ"],
          },
          {
            name: "Contact",
            path: "/contact",
            description: "Low-friction lead capture and calendar booking.",
            sections: ["Form", "Book a call"],
          },
        ];
        break;
      case 2:
        this.spec.features = [
          "Create or join an audio-only room with a shareable link",
          "Live active-speaker highlighting",
          "AI listener that turns conversation into a spec",
          "Markdown export and structured JSON spec",
        ];
        this.spec.design = {
          style: "Dark, calm, high-contrast product UI",
          primaryColor: "#7C5CFF",
          typography: "Inter or system sans with tight display headings",
          notes:
            "Generous spacing, soft violet glows, and audio-level accents that feel alive without distracting from the call.",
        };
        break;
      case 3:
        this.spec.techStack = [
          "Next.js App Router",
          "TypeScript",
          "Tailwind CSS",
          "PostgreSQL + Prisma",
          "Socket.io + WebRTC",
        ];
        this.spec.openQuestions = [
          "Which CRM should receive new leads?",
          "Is there existing brand photography or illustration?",
          "Do you need multi-language support at launch?",
        ];
        break;
      default:
        break;
    }
  }

  private publishSpec(): void {
    const updatedAt = new Date();
    const markdown = renderSpecMarkdown(this.spec, updatedAt);

    this.emit("spec", {
      roomId: this.roomId,
      markdown,
      jsonSpec: JSON.parse(JSON.stringify(this.spec)) as WebsiteSpec,
      updatedAt: updatedAt.toISOString(),
    });
  }

  /**
   * A short, quiet two-tone chime stands in for the agent's spoken response
   * so the 24 kHz playback path can be verified end to end.
   */
  private emitResponseTone(): void {
    const durationSeconds = 0.28;
    const sampleCount = Math.floor(
      PCM_OUTPUT_SAMPLE_RATE * durationSeconds,
    );
    const pcm = new Int16Array(sampleCount);
    const fadeSamples = Math.floor(PCM_OUTPUT_SAMPLE_RATE * 0.03);

    for (let i = 0; i < sampleCount; i += 1) {
      const t = i / PCM_OUTPUT_SAMPLE_RATE;
      const fadeIn = Math.min(1, i / fadeSamples);
      const fadeOut = Math.min(1, (sampleCount - i) / fadeSamples);
      const envelope = Math.min(fadeIn, fadeOut);
      const sample =
        0.55 * Math.sin(2 * Math.PI * 523.25 * t) +
        0.25 * Math.sin(2 * Math.PI * 783.99 * t);

      pcm[i] = Math.round(sample * envelope * 0.1 * 0x7fff);
    }

    const data = pcm.buffer.slice(
      pcm.byteOffset,
      pcm.byteOffset + pcm.byteLength,
    );

    this.emit("audio", {
      roomId: this.roomId,
      sequence: this.audioSequence,
      sampleRate: 24000,
      channels: 1,
      format: "pcm16le",
      data,
    });
    this.audioSequence += 1;
  }

  private clearTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private emit<K extends keyof GeminiLiveBridgeEvents>(
    event: K,
    ...args: Parameters<GeminiLiveBridgeEvents[K]>
  ): void {
    this.emitter.emit(event, ...args);
  }
}
