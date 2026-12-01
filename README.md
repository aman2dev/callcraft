# CallCraft

A full-stack TypeScript monorepo for **audio-only voice meetings** with an **AI Forward-Deployed Engineer (FDE)** that drafts a website specification live during the call.

Built with the PERN stack plus Turborepo:

- **Next.js App Router + Tailwind CSS** — lobby and Google Meet-style voice room
- **Node.js + Express + Socket.io + `ws`** — rooms, signaling, PCM audio bridge
- **PostgreSQL + Prisma** — rooms, participants, live spec documents
- **WebRTC** — peer-to-peer browser voice, audio only (no video anywhere)

---

## What is included

- **Lobby** (`/`) — create a room (generates an 8-character room ID) or join by ID/invite link.
- **Voice room** (`/room/[roomId]`) — participant tiles, active-speaker glow, a dedicated FDE AI Agent card, and a collapsible live spec drawer.
- **`useWebRTC`** — Socket.io signaling, peer connections, remote audio elements, audio-level metering, AI audio playback.
- **`useAudioStream`** — microphone capture, smoothed level metering, and downsampling to **16 kHz mono PCM16** chunks.
- **`geminiLiveBridge`** — placeholder bridge that accepts 16 kHz PCM, emits **24 kHz PCM** responses, and publishes Markdown + JSON spec updates. Mock mode works with no API key.
- **REST API** — create/fetch rooms, fetch the saved JSON spec, fetch/download the saved `.md` spec.
- **Optional raw WebSocket audio gateway** — `ws://localhost:4000/ws/audio?roomId=...` for clients that prefer binary frames over Socket.io events.

---

## Repository layout

```text
callCarft/
├── apps/
│   ├── web/                         # Next.js App Router UI
│   │   └── src/
│   │       ├── app/
│   │       │   ├── page.tsx         # Lobby
│   │       │   └── room/[roomId]/   # Voice room
│   │       ├── components/          # Room UI, tiles, spec drawer, controls
│   │       ├── hooks/
│   │       │   ├── useAudioStream.ts
│   │       │   └── useWebRTC.ts
│   │       └── lib/                 # API client, socket factory, utils
│   └── server/                      # Express + Socket.io + ws
│       └── src/
│           ├── config/              # env validation, logger
│           ├── routes/              # REST endpoints
│           ├── services/            # room service, presence, Gemini bridge
│           ├── sockets/             # signaling, rooms, audio, ws gateway
│           └── middleware/
├── packages/
│   ├── db/                          # Prisma schema, client, repositories
│   └── shared/                      # Shared events, WebRTC + audio + spec types
├── docker-compose.yml               # PostgreSQL 16
├── turbo.json
├── tsconfig.base.json
└── .env.example
```

---

## Quick start

### 1. Prerequisites

- Node.js **20.9+**
- pnpm **10+**
- PostgreSQL 16 (Docker is easiest)

### 2. Install

```bash
pnpm install
```

### 3. Start PostgreSQL

```bash
docker compose up -d
```

### 4. Configure environment

```bash
cp apps/server/.env.example apps/server/.env
cp apps/web/.env.example apps/web/.env.local
cp packages/db/.env.example packages/db/.env   # used by Prisma CLI commands
```

The defaults match `docker-compose.yml`:

```env
DATABASE_URL="postgresql://callcraft:callcraft@localhost:5432/callcraft?schema=public"
PORT=4000
CLIENT_ORIGIN="http://localhost:3000"
NEXT_PUBLIC_SERVER_URL="http://localhost:4000"
AI_MOCK_MODE=true
```

### 5. Create the database schema

For a fresh scaffold, push the Prisma schema directly:

```bash
pnpm db:push
```

Or create a migration:

```bash
pnpm --filter @callcraft/db exec prisma migrate dev --name init
```

### 6. Run everything

```bash
pnpm dev
```

- Web: <http://localhost:3000>
- API: <http://localhost:4000>
- Health: <http://localhost:4000/health>

Turborepo builds `packages/shared` and `packages/db` first, then starts the web and server watchers.

---

## Useful scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Run all workspaces in watch mode |
| `pnpm build` | Build packages, API, and Next app |
| `pnpm typecheck` | TypeScript checks across the monorepo |
| `pnpm lint` | ESLint across the monorepo |
| `pnpm db:generate` | Regenerate the Prisma client |
| `pnpm db:push` | Push the schema to PostgreSQL |
| `pnpm db:migrate` | Create/apply a Prisma migration |
| `pnpm db:studio` | Open Prisma Studio |

---

## Environment variables

### `apps/server/.env`

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL connection string (required) |
| `PORT` | `4000` | API + Socket.io port |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Comma-separated allowed browser origins |
| `GEMINI_API_KEY` | empty | Reserved for the real Gemini Live bridge |
| `GEMINI_LIVE_MODEL` | `gemini-2.0-flash-live-001` | Live model identifier |
| `AI_MOCK_MODE` | `true` | Deterministic mock spec/audio updates |

### `apps/web/.env.local`

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SERVER_URL` | `http://localhost:4000` | API + Socket.io base URL |

---

## How the audio pipeline works

```text
Browser mic (48 kHz float)
        │  useAudioStream: box-filter downsample + PCM16 conversion
        ▼
16 kHz mono PCM16 chunks
        │  Socket.io "audio-chunk" (or ws://.../ws/audio)
        ▼
GeminiLiveBridge.pushAudio()
        │  mock mode: timer-driven spec updates + a short chime
        ▼
24 kHz mono PCM16 "ai-audio-chunk"  +  "spec-updated" Markdown
        │
        ├── Web Audio API playback (AI agent speaking indicator)
        └── Prisma upsert → spec_documents → live spec drawer
```

Voice itself travels **peer-to-peer over WebRTC**. Socket.io is only the signaling channel (`offer`, `answer`, `ice-candidate`); the server never relays human audio.

### Audio-only guarantees

- `getUserMedia` requests **audio only** (`video: false`).
- No video tracks, video elements, or video signaling exist anywhere.
- Remote audio is rendered through hidden `<audio autoPlay>` elements.

---

## Socket.io events

### Client → server

| Event | Payload |
| --- | --- |
| `join-room` | `{ roomId, displayName }` + ack |
| `offer` | `{ roomId, targetSocketId, description }` |
| `answer` | `{ roomId, targetSocketId, description }` |
| `ice-candidate` | `{ roomId, targetSocketId, candidate }` |
| `toggle-mute` | `{ roomId, muted }` |
| `toggle-ai-listener` | `{ roomId, active }` |
| `audio-chunk` | `AudioChunkMessage` (16 kHz PCM16) |
| `leave-room` | `{ roomId }` |

### Server → client

| Event | Payload |
| --- | --- |
| `room-state` | `{ roomId, participants, aiListenerActive }` |
| `user-joined` / `user-left` | participant roster updates |
| `offer` / `answer` / `ice-candidate` | relayed with `fromSocketId` |
| `mute-toggled` | `{ socketId, muted }` |
| `ai-listener-toggled` | `{ roomId, active, bySocketId }` |
| `spec-updated` | `{ roomId, markdown, jsonSpec, updatedAt }` |
| `ai-audio-chunk` | 24 kHz PCM16 audio |
| `error` | `{ message, code? }` |

All event contracts live in `packages/shared/src/events.ts`, `webrtc.ts`, `audio.ts`, and `spec.ts`.

---

## REST API

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/rooms` | Create a room (`{ title? }`) |
| `GET` | `/api/rooms/:roomId` | Room detail + participant count |
| `GET` | `/api/rooms/:roomId/spec` | Saved spec as JSON (`markdownContent`, `jsonSpec`) |
| `GET` | `/api/rooms/:roomId/spec.md` | Saved spec as `text/markdown` |

A room is created with a starter Markdown spec, so the drawer always has something to show.

---

## Database schema

- `rooms` — `id`, `title`, `status`, `createdAt`
- `participants` — `id`, `roomId`, `name`, `role`, `createdAt`
- `spec_documents` — `id`, `roomId`, `markdownContent`, `jsonSpec`, `updatedAt`

`packages/db/src/repositories/` exposes typed repository helpers (`roomRepository`, `participantRepository`, `specDocumentRepository`) and a singleton Prisma client.

---

## Replacing the mock AI bridge

`apps/server/src/services/geminiLiveBridge.ts` is intentionally shaped like a Gemini Live session:

- `pushAudio(chunk)` receives 16 kHz mono PCM16
- `audio` events emit 24 kHz mono PCM16
- `spec` events emit Markdown + structured JSON

To wire the real API:

1. Add the Gemini Live SDK to `apps/server`.
2. Open a live session in `start()`.
3. Forward `pushAudio` chunks to `sendRealtimeInput` with `audio/pcm;rate=16000`.
4. Translate model audio responses into `audio` events at 24 kHz.
5. Translate tool calls / structured output into `spec` events.
6. Set `AI_MOCK_MODE=false` and provide `GEMINI_API_KEY`.

The rest of the app (persistence, broadcasting, drawer, audio playback) does not need to change.

---

## Scaffold notes / limitations

- Presence is **in-memory** per server process. Use Redis (or a Socket.io adapter) before scaling horizontally.
- There is **no authentication or room authorization** yet. Anyone with a room ID can join and toggle the AI listener.
- WebRTC uses public STUN servers only. Add a TURN server for restrictive networks.
- `ScriptProcessorNode` is used for PCM capture to keep the scaffold dependency-free; migrate to an `AudioWorklet` for production.
- The mock bridge advances the spec on a timer. Real Gemini Live integration is a marked TODO.
- The AI listener toggle is room-wide and can be changed by any participant.

---

## License

MIT
