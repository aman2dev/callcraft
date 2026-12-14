export interface DesignUpdatePayload {
  roomId: string;
  html: string;
  title: string;
  changeSummary: string;
  revision: number;
  updatedAt: string;
}

export interface DesignStatusPayload {
  roomId: string;
  generating: boolean;
  message?: string;
}

export interface AiTranscriptPayload {
  roomId: string;
  speaker: "user" | "ai";
  text: string;
  final: boolean;
}

