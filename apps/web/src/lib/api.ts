import type {
  RoomDetail,
  RoomSummary,
  SpecDocumentPayload,
} from "@callcraft/shared";

export const SERVER_URL = (
  process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000"
).replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const headers = new Headers(init?.headers);

  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${SERVER_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;

    throw new ApiError(
      body?.error ?? `Request failed with status ${response.status}`,
      response.status,
    );
  }

  return (await response.json()) as T;
}

export async function createRoom(title?: string): Promise<RoomSummary> {
  const data = await request<{ room: RoomSummary }>("/api/rooms", {
    method: "POST",
    body: JSON.stringify({ title: title?.trim() || undefined }),
  });

  return data.room;
}

export async function fetchRoom(roomId: string): Promise<RoomDetail> {
  const data = await request<{ room: RoomDetail }>(
    `/api/rooms/${encodeURIComponent(roomId)}`,
  );

  return data.room;
}

export async function fetchSpec(
  roomId: string,
): Promise<SpecDocumentPayload> {
  const data = await request<{ spec: SpecDocumentPayload }>(
    `/api/rooms/${encodeURIComponent(roomId)}/spec`,
  );

  return data.spec;
}

export function specMarkdownUrl(roomId: string): string {
  return `${SERVER_URL}/api/rooms/${encodeURIComponent(roomId)}/spec.md`;
}
