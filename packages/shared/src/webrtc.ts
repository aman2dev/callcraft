export type SdpType = "offer" | "answer";

/**
 * A transport-neutral subset of RTCSessionDescriptionInit so the shared
 * package can be consumed by Node without DOM libs.
 */
export interface SdpDescription {
  type: SdpType;
  sdp: string;
}

export interface IceCandidate {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
  usernameFragment?: string | null;
}

export interface ClientOfferPayload {
  roomId: string;
  targetSocketId: string;
  description: SdpDescription;
}

export interface ClientAnswerPayload {
  roomId: string;
  targetSocketId: string;
  description: SdpDescription;
}

export interface ClientIceCandidatePayload {
  roomId: string;
  targetSocketId: string;
  candidate: IceCandidate;
}

export interface ServerOfferPayload {
  roomId: string;
  fromSocketId: string;
  fromName: string;
  description: SdpDescription;
}

export interface ServerAnswerPayload {
  roomId: string;
  fromSocketId: string;
  description: SdpDescription;
}

export interface ServerIceCandidatePayload {
  roomId: string;
  fromSocketId: string;
  candidate: IceCandidate;
}
