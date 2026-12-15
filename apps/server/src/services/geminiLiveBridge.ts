import { EventEmitter } from "node:events";
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
  type Session,
} from "@google/genai";
import {
  PCM_OUTPUT_SAMPLE_RATE,
  createEmptyWebsiteSpec,
  renderSpecMarkdown,
  type AiAudioChunkMessage,
  type AiTranscriptPayload,
  type AudioChunkMessage,
  type DesignStatusPayload,
  type DesignUpdatePayload,
  type SpecUpdatePayload,
  type WebsiteSpec,
} from "@callcraft/shared";
import { logger } from "../config/logger";
import {
  buildMockDashboardHtml,
  buildMockEcommerceHtml,
  buildMockWelcomeHtml,
} from "./mockTemplates";

export interface GeminiLiveBridgeOptions {
  roomId: string;
  projectName: string;
  apiKey?: string;
  model?: string;
  designModel?: string;
  mockMode?: boolean;
  initialSpec?: WebsiteSpec | null;
  initialDesignHtml?: string;
}

export interface GeminiLiveBridgeEvents {
  audio: (chunk: AiAudioChunkMessage) => void;
  spec: (payload: SpecUpdatePayload) => void;
  design: (payload: DesignUpdatePayload) => void;
  designStatus: (payload: DesignStatusPayload) => void;
  transcript: (payload: AiTranscriptPayload) => void;
  status: (status: "listening" | "paused" | "error") => void;
  error: (error: Error) => void;
}

type Listener<K extends keyof GeminiLiveBridgeEvents> =
  GeminiLiveBridgeEvents[K];

const MOCK_UPDATE_INTERVAL_MS = 8_000;

const LIVE_TOOLS: FunctionDeclaration[] = [
  {
    name: "request_design_update",
    description:
      "Generate or update the live interactive website/app UI preview shown in the user's iframe. Call this whenever you have enough context to create an initial layout or whenever the user requests any visual, structural, theme, copy, or feature change.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: "Short page or app title shown above the preview.",
        },
        changeSummary: {
          type: Type.STRING,
          description:
            "Concise 3-8 word summary of what changed (e.g., 'Created dark sneaker e-commerce storefront').",
        },
        instructions: {
          type: Type.STRING,
          description:
            "Detailed UI design instructions describing layout, sections, theme, colors, typography, interactive elements, and realistic sample data.",
        },
      },
      required: ["title", "changeSummary", "instructions"],
    },
  },
  {
    name: "update_website_spec",
    description:
      "Update the structured project specification (summary, goals, pages, features, design notes, tech stack, open questions) in the background.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        goals: { type: Type.ARRAY, items: { type: Type.STRING } },
        features: { type: Type.ARRAY, items: { type: Type.STRING } },
        techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
        openQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        designStyle: { type: Type.STRING },
        primaryColor: { type: Type.STRING },
        typography: { type: Type.STRING },
        designNotes: { type: Type.STRING },
        pages: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              path: { type: Type.STRING },
              description: { type: Type.STRING },
              sections: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["name", "path", "description", "sections"],
          },
        },
      },
    },
  },
];

function buildSystemInstruction(projectName: string): string {
  return [
    `You are CallCraft's AI Forward-Deployed Designer & Engineer working 1-on-1 with a user in Solo Mode on their project "${projectName}".`,
    "Keep your spoken responses warm, natural, and concise (2-3 short sentences max per turn).",
    "Your job is to:",
    "1. Listen to what the user wants to build (e.g. an e-commerce store, SaaS dashboard, portfolio, booking app).",
    "2. Ask smart, focused follow-up questions (niche/products, aesthetic/theme, key sections, target audience) without overwhelming them — ask 1 or 2 questions at a time.",
    "3. Call `request_design_update` as soon as you can show an initial concept, and call it again whenever they ask to change anything (colors, layout, sections, copy, components).",
    "4. Call `update_website_spec` periodically to keep their project specification up to date.",
    "When `request_design_update` returns status 'generating', tell the user you are updating the live preview right now and ask your next helpful follow-up question.",
  ].join("\n");
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:html)?\s*\n([\s\S]*?)\n```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

function ensureFullHtmlDocument(raw: string, title: string): string {
  const cleaned = stripCodeFences(raw);

  if (/<html[\s>]/i.test(cleaned) || /<!doctype\s+html/i.test(cleaned)) {
    return cleaned;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <title>${title.replaceAll("<", "&lt;")}</title>
</head>
<body>
${cleaned}
</body>
</html>`;
}

/**
 * Bridge between a room's 16 kHz PCM microphone stream, optional text prompts,
 * Gemini Live two-way audio, and the Solo Mode live <iframe> design canvas.
 */
export class GeminiLiveBridge {
  private readonly emitter = new EventEmitter();
  private readonly roomId: string;
  private readonly projectName: string;
  private readonly apiKey?: string;
  private readonly model: string;
  private readonly designModel: string;
  private readonly mockMode: boolean;

  private spec: WebsiteSpec;
  private designHtml: string;
  private designRevision = 0;
  private active = false;
  private phase = 0;
  private timer: NodeJS.Timeout | null = null;
  private audioSequence = 0;
  private audioChunksReceived = 0;
  private lastAudioAt = 0;

  private genAi: GoogleGenAI | null = null;
  private liveSession: Session | null = null;
  private connecting = false;
  private designQueue: Promise<void> = Promise.resolve();

  constructor(options: GeminiLiveBridgeOptions) {
    this.roomId = options.roomId;
    this.projectName = options.projectName;
    this.apiKey = options.apiKey;
    this.model =
      options.model ?? "gemini-2.5-flash-native-audio-preview-12-2025";
    this.designModel = options.designModel ?? "gemini-2.5-flash";
    this.mockMode = options.mockMode ?? true;
    this.spec =
      options.initialSpec ?? createEmptyWebsiteSpec(options.projectName);
    this.designHtml =
      options.initialDesignHtml?.trim() ||
      buildMockWelcomeHtml(options.projectName);
    if (options.initialDesignHtml?.trim()) {
      this.designRevision = 1;
    }
  }

  get isActive(): boolean {
    return this.active;
  }

  get currentDesignHtml(): string {
    return this.designHtml;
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
      if (!this.apiKey) {
        this.active = false;
        this.emit("status", "error");
        this.emit(
          "error",
          new Error(
            "GEMINI_API_KEY is missing in apps/server/.env. Add a key or set AI_MOCK_MODE=true.",
          ),
        );
        return;
      }

      void this.connectLiveSession();
      return;
    }

    if (this.designRevision === 0) {
      this.publishDesign(
        this.projectName,
        "Loaded starter design canvas",
        this.designHtml,
      );
    }

    this.emit("transcript", {
      roomId: this.roomId,
      speaker: "ai",
      text: `Hi! Tell me what we're building for "${this.projectName}" — e-commerce, a dashboard, or a landing page — or type a tweak below.`,
      final: true,
    });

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
    this.closeLiveSession();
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

    if (!this.mockMode && this.liveSession) {
      const base64 = Buffer.from(chunk.data).toString("base64");
      try {
        this.liveSession.sendRealtimeInput({
          audio: {
            data: base64,
            mimeType: "audio/pcm;rate=16000",
          },
        });
      } catch (error) {
        logger.warn(`Failed forwarding PCM chunk in room ${this.roomId}`, error);
      }
    }
  }

  pushTextPrompt(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }

    this.emit("transcript", {
      roomId: this.roomId,
      speaker: "user",
      text: trimmed,
      final: true,
    });

    if (!this.mockMode) {
      if (!this.liveSession) {
        this.emit("error", new Error("AI session is still connecting. Try again in a moment."));
        return;
      }

      this.liveSession.sendClientContent({
        turns: [{ role: "user", parts: [{ text: trimmed }] }],
        turnComplete: true,
      });
      return;
    }

    this.clearTimer();
    this.handleMockPrompt(trimmed);
  }

  restoreDesign(html: string, changeSummary = "Restored earlier revision"): void {
    this.publishDesign(this.projectName, changeSummary, html);
  }

  private async connectLiveSession(): Promise<void> {
    if (this.connecting || this.liveSession || !this.apiKey) {
      return;
    }

    this.connecting = true;
    try {
      const ai = new GoogleGenAI({ apiKey: this.apiKey });
      this.genAi = ai;

      const session = await ai.live.connect({
        model: this.model,
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: buildSystemInstruction(this.projectName),
          tools: [{ functionDeclarations: LIVE_TOOLS }],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            logger.info(`Gemini Live connected for room ${this.roomId}`);
          },
          onmessage: (message: LiveServerMessage) => {
            this.handleLiveMessage(message);
          },
          onerror: (event) => {
            logger.error(`Gemini Live socket error in ${this.roomId}`, event.message);
            this.emit(
              "error",
              new Error(event.message || "Gemini Live connection error"),
            );
          },
          onclose: (event) => {
            logger.info(
              `Gemini Live closed for room ${this.roomId}: ${event.reason || event.code}`,
            );
            this.liveSession = null;
            if (this.active) {
              this.active = false;
              this.emit("status", "paused");
            }
          },
        },
      });

      if (!this.active) {
        session.close();
        return;
      }

      this.liveSession = session;
      session.sendClientContent({
        turns: [
          {
            role: "user",
            parts: [
              {
                text: `I just joined Solo Mode for project "${this.projectName}". Greet me briefly and ask what kind of website or app I want to design today.`,
              },
            ],
          },
        ],
        turnComplete: true,
      });
    } catch (error) {
      this.active = false;
      this.emit("status", "error");
      this.emit(
        "error",
        error instanceof Error
          ? error
          : new Error("Failed to connect to Gemini Live API"),
      );
    } finally {
      this.connecting = false;
    }
  }

  private closeLiveSession(): void {
    if (this.liveSession) {
      try {
        this.liveSession.close();
      } catch {
        // Ignore close errors during teardown.
      }
      this.liveSession = null;
    }
  }

  private handleLiveMessage(message: LiveServerMessage): void {
    const content = message.serverContent;

    if (content?.modelTurn?.parts) {
      for (const part of content.modelTurn.parts) {
        if (part.inlineData?.data) {
          const buf = Buffer.from(part.inlineData.data, "base64");
          const data = buf.buffer.slice(
            buf.byteOffset,
            buf.byteOffset + buf.byteLength,
          );
          this.emit("audio", {
            roomId: this.roomId,
            sequence: this.audioSequence,
            sampleRate: PCM_OUTPUT_SAMPLE_RATE,
            channels: 1,
            format: "pcm16le",
            data,
          });
          this.audioSequence += 1;
        }
      }
    }

    if (content?.inputTranscription?.text) {
      this.emit("transcript", {
        roomId: this.roomId,
        speaker: "user",
        text: content.inputTranscription.text,
        final: Boolean(content.turnComplete),
      });
    }

    if (content?.outputTranscription?.text) {
      this.emit("transcript", {
        roomId: this.roomId,
        speaker: "ai",
        text: content.outputTranscription.text,
        final: Boolean(content.turnComplete),
      });
    }

    if (message.toolCall?.functionCalls?.length) {
      this.handleToolCalls(message.toolCall.functionCalls);
    }
  }

  private handleToolCalls(
    calls: NonNullable<NonNullable<LiveServerMessage["toolCall"]>["functionCalls"]>,
  ): void {
    const responses: Array<{
      id?: string;
      name?: string;
      response: Record<string, unknown>;
    }> = [];

    for (const call of calls) {
      const args = (call.args ?? {}) as Record<string, unknown>;

      if (call.name === "request_design_update") {
        const title =
          typeof args.title === "string" && args.title.trim()
            ? args.title.trim()
            : this.projectName;
        const changeSummary =
          typeof args.changeSummary === "string" && args.changeSummary.trim()
            ? args.changeSummary.trim()
            : "Updated live design";
        const instructions =
          typeof args.instructions === "string" ? args.instructions : changeSummary;

        this.enqueueDesignGeneration(title, changeSummary, instructions);
        responses.push({
          id: call.id,
          name: call.name,
          response: {
            status: "generating",
            message:
              "Live iframe preview update started in the background. Let the user know and ask a helpful follow-up question.",
          },
        });
      } else if (call.name === "update_website_spec") {
        this.mergeSpecUpdate(args);
        this.publishSpec();
        responses.push({
          id: call.id,
          name: call.name,
          response: { status: "updated" },
        });
      }
    }

    if (responses.length > 0 && this.liveSession) {
      this.liveSession.sendToolResponse({ functionResponses: responses });
    }
  }

  private enqueueDesignGeneration(
    title: string,
    changeSummary: string,
    instructions: string,
  ): void {
    this.designQueue = this.designQueue
      .then(async () => {
        if (!this.genAi) {
          return;
        }

        this.emit("designStatus", {
          roomId: this.roomId,
          generating: true,
          message: changeSummary,
        });

        const prompt = [
          "You are an expert UI/UX designer generating a single-file interactive HTML5 + Tailwind CSS preview.",
          "Return ONLY raw HTML (no markdown fences, no commentary). Start with <!DOCTYPE html>.",
          "Requirements:",
          "- Include <script src=\"https://cdn.tailwindcss.com\"></script> in <head>.",
          "- Make it responsive, modern, polished, with realistic domain copy, icons (inline SVG), and balanced spacing.",
          "- Include lightweight vanilla JS inside <script> only if needed for interactive tabs, cart count, filters, or theme toggles.",
          `Project: ${title}`,
          `Requested change: ${changeSummary}`,
          `Design instructions: ${instructions}`,
          this.designRevision > 0
            ? `Current HTML (preserve what wasn't asked to change, and apply the requested updates cleanly):\n${this.designHtml}`
            : "Create a complete initial layout from scratch.",
        ].join("\n\n");

        const result = await this.genAi.models.generateContent({
          model: this.designModel,
          contents: prompt,
        });

        const rawHtml = result.text ?? "";
        if (!rawHtml.trim()) {
          throw new Error("Design generator returned empty HTML.");
        }

        const fullHtml = ensureFullHtmlDocument(rawHtml, title);
        this.publishDesign(title, changeSummary, fullHtml);
      })
      .catch((error: unknown) => {
        logger.error(`Design generation failed in room ${this.roomId}`, error);
        this.emit("error", new Error("Could not update the design preview."));
      })
      .finally(() => {
        this.emit("designStatus", {
          roomId: this.roomId,
          generating: false,
        });
      });
  }

  private mergeSpecUpdate(args: Record<string, unknown>): void {
    if (typeof args.summary === "string") {
      this.spec.summary = args.summary;
    }
    if (Array.isArray(args.goals)) {
      this.spec.goals = args.goals.map(String);
    }
    if (Array.isArray(args.features)) {
      this.spec.features = args.features.map(String);
    }
    if (Array.isArray(args.techStack)) {
      this.spec.techStack = args.techStack.map(String);
    }
    if (Array.isArray(args.openQuestions)) {
      this.spec.openQuestions = args.openQuestions.map(String);
    }
    if (typeof args.designStyle === "string") {
      this.spec.design.style = args.designStyle;
    }
    if (typeof args.primaryColor === "string") {
      this.spec.design.primaryColor = args.primaryColor;
    }
    if (typeof args.typography === "string") {
      this.spec.design.typography = args.typography;
    }
    if (typeof args.designNotes === "string") {
      this.spec.design.notes = args.designNotes;
    }
    if (Array.isArray(args.pages)) {
      this.spec.pages = args.pages
        .filter(
          (page): page is Record<string, unknown> =>
            Boolean(page && typeof page === "object"),
        )
        .map((page) => ({
          name: String(page.name ?? "Page"),
          path: String(page.path ?? "/"),
          description: String(page.description ?? ""),
          sections: Array.isArray(page.sections)
            ? page.sections.map(String)
            : [],
        }));
    }
  }

  private handleMockPrompt(prompt: string): void {
    const lower = prompt.toLowerCase();
    const dark = !lower.includes("light");

    if (
      lower.includes("dashboard") ||
      lower.includes("analytics") ||
      lower.includes("admin") ||
      lower.includes("kpi")
    ) {
      const html = buildMockDashboardHtml(this.projectName, dark);
      this.publishDesign(
        `${this.projectName} Dashboard`,
        `Mock ${dark ? "dark" : "light"} analytics dashboard`,
        html,
      );
      this.spec.summary = `${this.projectName} analytics dashboard with real-time KPIs, revenue chart, and activity feed.`;
      this.spec.design.style = dark ? "Dark slate dashboard" : "Clean light dashboard";
      this.spec.design.primaryColor = "#6366F1";
      this.publishSpec();
      this.emit("transcript", {
        roomId: this.roomId,
        speaker: "ai",
        text: "Updated the preview to an analytics dashboard! Which metrics or filters matter most for your main view?",
        final: true,
      });
      this.emitResponseTone();
      return;
    }

    const html = buildMockEcommerceHtml(this.projectName, dark);
    this.publishDesign(
      `${this.projectName} Storefront`,
      `Applied "${prompt.slice(0, 48)}"`,
      html,
    );
    this.spec.summary = `${this.projectName} storefront tailored from prompt: "${prompt}".`;
    this.spec.design.style = dark ? "Dark editorial storefront" : "Light minimal storefront";
    this.spec.design.primaryColor = "#10B981";
    this.publishSpec();
    this.emit("transcript", {
      roomId: this.roomId,
      speaker: "ai",
      text: `I updated the live preview based on "${prompt}". Would you like to adjust the hero, product grid, or color palette next?`,
      final: true,
    });
    this.emitResponseTone();
  }

  private tick(): void {
    if (!this.active || this.phase > 3) {
      this.clearTimer();
      return;
    }

    this.advanceSpec(this.phase);

    if (this.phase === 1) {
      this.publishDesign(
        `${this.projectName} — Storefront`,
        "Mock preview: E-commerce storefront draft",
        buildMockEcommerceHtml(this.projectName, true),
      );
      this.emit("transcript", {
        roomId: this.roomId,
        speaker: "ai",
        text: "Drafted an e-commerce storefront concept. Want me to adjust the products, colors, or switch to a dashboard?",
        final: true,
      });
    } else if (this.phase === 2) {
      this.publishDesign(
        `${this.projectName} — Light Variant`,
        "Mock preview: Light theme comparison",
        buildMockEcommerceHtml(this.projectName, false),
      );
    }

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
        this.spec.summary = `${this.projectName} is a voice-first website project shaped live in Solo Mode with CallCraft's AI designer.`;
        this.spec.goals = [
          "Explain the product in under 10 seconds",
          "Align on visual layout live before building production code",
          "Give every visitor one obvious next action",
        ];
        break;
      case 1:
        this.spec.pages = [
          {
            name: "Home",
            path: "/",
            description:
              "Hero showcase, featured catalog, social proof, and primary CTA.",
            sections: ["Announcement bar", "Header", "Hero", "Featured Grid"],
          },
          {
            name: "Collections",
            path: "/collections",
            description: "Filterable catalog with quick-add actions.",
            sections: ["Category pills", "Product grid", "Reviews"],
          },
        ];
        break;
      case 2:
        this.spec.features = [
          "Live interactive iframe preview updated by voice",
          "Dark & light theme exploration",
          "Exportable HTML + Tailwind source and Markdown spec",
        ];
        this.spec.design = {
          style: "Modern editorial storefront",
          primaryColor: "#10B981",
          typography: "Inter / system sans",
          notes: "Clean contrast, clear pricing, and focused primary CTAs.",
        };
        break;
      case 3:
        this.spec.techStack = [
          "Next.js App Router",
          "TypeScript",
          "Tailwind CSS",
          "PostgreSQL + Prisma",
          "Gemini Live API",
        ];
        this.spec.openQuestions = [
          "Which payment provider or checkout flow do you prefer?",
          "Do you want a light or dark default theme?",
        ];
        break;
      default:
        break;
    }
  }

  private publishDesign(
    title: string,
    changeSummary: string,
    html: string,
  ): void {
    this.designHtml = html;
    this.designRevision += 1;
    this.emit("design", {
      roomId: this.roomId,
      html,
      title,
      changeSummary,
      revision: this.designRevision,
      updatedAt: new Date().toISOString(),
    });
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
