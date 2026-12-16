"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AiAudioChunkMessage,
  AiTranscriptPayload,
  DesignStatusPayload,
  DesignUpdatePayload,
  ParticipantSummary,
  ServerAnswerPayload,
  ServerIceCandidatePayload,
  ServerOfferPayload,
  SpecUpdatePayload,
} from "@callcraft/shared";
import { createRoomSocket, type RoomSocket } from "@/lib/socket";

export type ConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

interface UseWebRTCOptions {
  roomId: string;
  displayName: string;
  enabled: boolean;
  mediaReady: boolean;
  localStream: MediaStream | null;
}

interface UseWebRTCResult {
  connectionState: ConnectionState;
  participants: ParticipantSummary[];
  remoteStreams: Record<string, MediaStream>;
  audioLevels: Record<string, number>;
  selfSocketId: string | null;
  isMuted: boolean;
  toggleMute: () => void;
  aiListenerActive: boolean;
  toggleAiListener: () => void;
  agentSpeaking: boolean;
  specUpdate: SpecUpdatePayload | null;
  designUpdate: DesignUpdatePayload | null;
  designStatus: DesignStatusPayload;
  transcripts: AiTranscriptPayload[];
  error: string | null;
  leave: () => void;
  sendAudioChunk: (data: ArrayBuffer, sequence: number) => void;
  sendTextPrompt: (text: string) => void;
  restoreDesign: (html: string, changeSummary?: string) => void;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

function toArrayBuffer(data: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (data instanceof ArrayBuffer) {
    return data;
  }

  return data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  ) as ArrayBuffer;
}

/**
 * Owns the Socket.io signaling connection, peer audio connections, remote
 * audio-level metering, AI response playback, and the live spec subscription.
 */
export function useWebRTC({
  roomId,
  displayName,
  enabled,
  mediaReady,
  localStream,
}: UseWebRTCOptions): UseWebRTCResult {
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("idle");
  const [participants, setParticipants] = useState<ParticipantSummary[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<
    Record<string, MediaStream>
  >({});
  const [audioLevels, setAudioLevels] = useState<Record<string, number>>({});
  const [selfSocketId, setSelfSocketId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [aiListenerActive, setAiListenerActive] = useState(false);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [specUpdate, setSpecUpdate] = useState<SpecUpdatePayload | null>(null);
  const [designUpdate, setDesignUpdate] = useState<DesignUpdatePayload | null>(
    null,
  );
  const [designStatus, setDesignStatus] = useState<DesignStatusPayload>({
    roomId,
    generating: false,
  });
  const [transcripts, setTranscripts] = useState<AiTranscriptPayload[]>([]);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<RoomSocket | null>(null);
  const localStreamRef = useRef<MediaStream | null>(localStream);
  const peersRef = useRef(new Map<string, RTCPeerConnection>());
  const pendingIceRef = useRef(new Map<string, RTCIceCandidateInit[]>());
  const analysersRef = useRef(new Map<string, AnalyserNode>());
  const analyserSourcesRef = useRef(
    new Map<string, MediaStreamAudioSourceNode>(),
  );
  const audioContextRef = useRef<AudioContext | null>(null);
  const zeroGainRef = useRef<GainNode | null>(null);
  const nextAiPlayTimeRef = useRef(0);
  const agentSpeakingTimerRef = useRef<number | null>(null);
  const aiListenerActiveRef = useRef(false);
  const mutedRef = useRef(false);
  const joinedRef = useRef(false);
  const leavingRef = useRef(false);

  localStreamRef.current = localStream;

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") {
      return null;
    }

    if (!audioContextRef.current) {
      const AudioContextCtor =
        window.AudioContext ??
        (
          window as Window & {
            webkitAudioContext?: typeof AudioContext;
          }
        ).webkitAudioContext;

      if (!AudioContextCtor) {
        return null;
      }

      const context = new AudioContextCtor();
      const silentGain = context.createGain();
      silentGain.gain.value = 0;
      silentGain.connect(context.destination);

      audioContextRef.current = context;
      zeroGainRef.current = silentGain;
    }

    const context = audioContextRef.current;

    if (context.state === "suspended") {
      void context.resume().catch(() => undefined);
    }

    return context;
  }, []);

  const attachAnalyser = useCallback(
    (peerId: string, stream: MediaStream): void => {
      if (analysersRef.current.has(peerId)) {
        return;
      }

      const context = ensureAudioContext();

      if (!context || !zeroGainRef.current) {
        return;
      }

      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.65;

      source.connect(analyser);
      analyser.connect(zeroGainRef.current);

      analysersRef.current.set(peerId, analyser);
      analyserSourcesRef.current.set(peerId, source);
    },
    [ensureAudioContext],
  );

  const closePeer = useCallback((peerId: string): void => {
    const peer = peersRef.current.get(peerId);

    if (peer) {
      peer.onicecandidate = null;
      peer.ontrack = null;
      peer.onconnectionstatechange = null;
      peer.close();
      peersRef.current.delete(peerId);
    }

    pendingIceRef.current.delete(peerId);

    const analyser = analysersRef.current.get(peerId);

    if (analyser) {
      analyser.disconnect();
      analysersRef.current.delete(peerId);
    }

    const source = analyserSourcesRef.current.get(peerId);

    if (source) {
      source.disconnect();
      analyserSourcesRef.current.delete(peerId);
    }

    setRemoteStreams((previous) => {
      if (!(peerId in previous)) {
        return previous;
      }

      const next = { ...previous };
      delete next[peerId];
      return next;
    });

    setAudioLevels((previous) => {
      if (!(peerId in previous)) {
        return previous;
      }

      const next = { ...previous };
      delete next[peerId];
      return next;
    });
  }, []);

  const closeAllPeers = useCallback((): void => {
    for (const peerId of Array.from(peersRef.current.keys())) {
      closePeer(peerId);
    }
  }, [closePeer]);

  const playAiChunk = useCallback(
    (chunk: AiAudioChunkMessage): void => {
      const context = ensureAudioContext();

      if (!context) {
        return;
      }

      const raw = toArrayBuffer(chunk.data);
      const pcm = new Int16Array(raw);

      if (pcm.length === 0) {
        return;
      }

      const samples = new Float32Array(pcm.length);

      for (let i = 0; i < pcm.length; i += 1) {
        samples[i] = (pcm[i] ?? 0) / 0x8000;
      }

      const buffer = context.createBuffer(
        1,
        samples.length,
        chunk.sampleRate,
      );
      buffer.copyToChannel(samples, 0);

      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);

      const startAt = Math.max(
        context.currentTime + 0.02,
        nextAiPlayTimeRef.current,
      );
      source.start(startAt);
      nextAiPlayTimeRef.current = startAt + buffer.duration;

      setAgentSpeaking(true);

      if (agentSpeakingTimerRef.current !== null) {
        window.clearTimeout(agentSpeakingTimerRef.current);
      }

      const speakingForMs =
        Math.max(
          0,
          (startAt - context.currentTime + buffer.duration) * 1000,
        ) + 220;

      agentSpeakingTimerRef.current = window.setTimeout(() => {
        setAgentSpeaking(false);
      }, speakingForMs);
    },
    [ensureAudioContext],
  );

  useEffect(() => {
    const tracks = localStreamRef.current?.getAudioTracks() ?? [];
    tracks.forEach((track) => {
      track.enabled = !mutedRef.current;
    });
  }, [localStream, enabled]);

  useEffect(() => {
    if (!enabled) {
      setAudioLevels({});
      return;
    }

    const timeData = new Uint8Array(512);

    const interval = window.setInterval(() => {
      if (analysersRef.current.size === 0) {
        return;
      }

      const measured: Record<string, number> = {};

      for (const [peerId, analyser] of analysersRef.current) {
        analyser.getByteTimeDomainData(timeData);
        let sum = 0;

        for (let i = 0; i < timeData.length; i += 1) {
          const value = ((timeData[i] ?? 128) - 128) / 128;
          sum += value * value;
        }

        measured[peerId] = Math.min(
          1,
          Math.sqrt(sum / timeData.length) * 4,
        );
      }

      setAudioLevels((previous) => {
        const next: Record<string, number> = {};

        for (const [peerId, level] of Object.entries(measured)) {
          next[peerId] = Math.max(level, (previous[peerId] ?? 0) * 0.72);
        }

        return next;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !mediaReady || !displayName.trim()) {
      setConnectionState("idle");
      return;
    }

    leavingRef.current = false;
    const socket = createRoomSocket();
    socketRef.current = socket;
    setConnectionState("connecting");
    setError(null);
    setParticipants([]);
    setSelfSocketId(null);
    setSpecUpdate(null);
    aiListenerActiveRef.current = false;
    setAiListenerActive(false);

    const join = (): void => {
      socket.emit(
        "join-room",
        { roomId, displayName: displayName.trim() },
        (response) => {
          if (!response.ok) {
            leavingRef.current = true;
            socket.disconnect();
            setConnectionState("error");
            setError(response.error ?? "Could not join the room.");
            return;
          }

          joinedRef.current = true;
          setSelfSocketId(socket.id ?? null);
          setParticipants(response.participants ?? []);
          const active = Boolean(response.aiListenerActive);
          aiListenerActiveRef.current = active;
          setAiListenerActive(active);
          setConnectionState("connected");
          setError(null);
        },
      );
    };

    const createPeer = (peerId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(peerId);

      if (existing) {
        return existing;
      }

      const peer = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      peersRef.current.set(peerId, peer);

      const stream = localStreamRef.current;

      if (stream) {
        for (const track of stream.getAudioTracks()) {
          peer.addTrack(track, stream);
        }
      }

      peer.onicecandidate = (event) => {
        if (!event.candidate) {
          return;
        }

        socket.emit("ice-candidate", {
          roomId,
          targetSocketId: peerId,
          candidate: {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex,
            usernameFragment: event.candidate.usernameFragment,
          },
        });
      };

      peer.ontrack = (event) => {
        const remote =
          event.streams[0] ?? new MediaStream([event.track]);

        setRemoteStreams((previous) => ({
          ...previous,
          [peerId]: remote,
        }));
        attachAnalyser(peerId, remote);
      };

      peer.onconnectionstatechange = () => {
        if (
          peer.connectionState === "failed" ||
          peer.connectionState === "closed"
        ) {
          closePeer(peerId);
        }
      };

      return peer;
    };

    const flushPendingIce = async (
      peerId: string,
      peer: RTCPeerConnection,
    ): Promise<void> => {
      const queued = pendingIceRef.current.get(peerId);

      if (!queued) {
        return;
      }

      pendingIceRef.current.delete(peerId);

      for (const candidate of queued) {
        try {
          await peer.addIceCandidate(candidate);
        } catch {
          // A stale candidate is harmless; later candidates still apply.
        }
      }
    };

    const sendOffer = async (peerId: string): Promise<void> => {
      try {
        const peer = createPeer(peerId);
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);

        if (!offer.sdp) {
          return;
        }

        socket.emit("offer", {
          roomId,
          targetSocketId: peerId,
          description: { type: "offer", sdp: offer.sdp },
        });
      } catch {
        setError("Could not start the audio connection to a participant.");
      }
    };

    const handleOffer = async (
      payload: ServerOfferPayload,
    ): Promise<void> => {
      try {
        const peer = createPeer(payload.fromSocketId);
        await peer.setRemoteDescription({
          type: "offer",
          sdp: payload.description.sdp,
        });
        await flushPendingIce(payload.fromSocketId, peer);
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);

        if (!answer.sdp) {
          return;
        }

        socket.emit("answer", {
          roomId,
          targetSocketId: payload.fromSocketId,
          description: { type: "answer", sdp: answer.sdp },
        });
      } catch {
        setError("Could not answer a peer's audio offer.");
      }
    };

    const handleAnswer = async (
      payload: ServerAnswerPayload,
    ): Promise<void> => {
      const peer = peersRef.current.get(payload.fromSocketId);

      if (!peer) {
        return;
      }

      try {
        await peer.setRemoteDescription({
          type: "answer",
          sdp: payload.description.sdp,
        });
        await flushPendingIce(payload.fromSocketId, peer);
      } catch {
        setError("Could not complete a peer audio connection.");
      }
    };

    const handleIceCandidate = async (
      payload: ServerIceCandidatePayload,
    ): Promise<void> => {
      const candidate = payload.candidate as RTCIceCandidateInit;
      const peer = peersRef.current.get(payload.fromSocketId);

      if (!peer || !peer.remoteDescription) {
        const queue =
          pendingIceRef.current.get(payload.fromSocketId) ?? [];
        queue.push(candidate);
        pendingIceRef.current.set(payload.fromSocketId, queue);
        return;
      }

      try {
        await peer.addIceCandidate(candidate);
      } catch {
        // Ignore candidates that arrive after the connection closes.
      }
    };

    socket.on("connect", join);
    socket.on("disconnect", (reason) => {
      joinedRef.current = false;
      setSelfSocketId(null);
      closeAllPeers();

      if (leavingRef.current) {
        return;
      }

      setConnectionState(
        reason === "io client disconnect" ? "idle" : "reconnecting",
      );
    });
    socket.on("connect_error", () => {
      setConnectionState("error");
      setError("Cannot reach the signaling server. Is the API running?");
    });
    socket.on("room-state", (payload) => {
      setParticipants(payload.participants);
      aiListenerActiveRef.current = payload.aiListenerActive;
      setAiListenerActive(payload.aiListenerActive);
    });
    socket.on("user-joined", ({ participant }) => {
      setParticipants((previous) => {
        if (
          previous.some(
            (member) => member.socketId === participant.socketId,
          )
        ) {
          return previous;
        }

        return [...previous, participant];
      });

      if (joinedRef.current) {
        void sendOffer(participant.socketId);
      }
    });
    socket.on("user-left", ({ socketId }) => {
      setParticipants((previous) =>
        previous.filter((member) => member.socketId !== socketId),
      );
      closePeer(socketId);
    });
    socket.on("offer", (payload) => {
      void handleOffer(payload);
    });
    socket.on("answer", (payload) => {
      void handleAnswer(payload);
    });
    socket.on("ice-candidate", (payload) => {
      void handleIceCandidate(payload);
    });
    socket.on("mute-toggled", ({ socketId, muted }) => {
      setParticipants((previous) =>
        previous.map((member) =>
          member.socketId === socketId ? { ...member, muted } : member,
        ),
      );
    });
    socket.on("ai-listener-toggled", ({ active }) => {
      aiListenerActiveRef.current = active;
      setAiListenerActive(active);
    });
    socket.on("spec-updated", (payload) => {
      setSpecUpdate(payload);
    });
    socket.on("design-updated", (payload) => {
      setDesignUpdate(payload);
    });
    socket.on("design-status", (payload) => {
      setDesignStatus(payload);
    });
    socket.on("ai-transcript", (payload) => {
      setTranscripts((previous) => {
        const last = previous[previous.length - 1];
        if (last && last.speaker === payload.speaker && !last.final) {
          const next = [...previous];
          next[next.length - 1] = {
            ...payload,
            text: `${last.text}${payload.text}`,
          };
          return next;
        }
        return [...previous.slice(-24), payload];
      });
    });
    socket.on("ai-audio-chunk", (chunk) => {
      playAiChunk(chunk);
    });
    socket.on("error", (payload) => {
      setError(payload.message);
    });

    if (socket.connected) {
      join();
    }

    return () => {
      joinedRef.current = false;
      socket.removeAllListeners();
      socket.disconnect();

      if (socketRef.current === socket) {
        socketRef.current = null;
      }

      closeAllPeers();
    };
  }, [
    enabled,
    mediaReady,
    roomId,
    displayName,
    attachAnalyser,
    closePeer,
    closeAllPeers,
    playAiChunk,
  ]);

  useEffect(() => {
    return () => {
      if (agentSpeakingTimerRef.current !== null) {
        window.clearTimeout(agentSpeakingTimerRef.current);
      }

      if (audioContextRef.current) {
        void audioContextRef.current.close().catch(() => undefined);
      }

      audioContextRef.current = null;
      zeroGainRef.current = null;
    };
  }, []);

  const toggleMute = useCallback((): void => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setIsMuted(next);

    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });

    socketRef.current?.emit("toggle-mute", { roomId, muted: next });
  }, [roomId]);

  const toggleAiListener = useCallback((): void => {
    const next = !aiListenerActiveRef.current;
    aiListenerActiveRef.current = next;
    setAiListenerActive(next);

    socketRef.current?.emit("toggle-ai-listener", {
      roomId,
      active: next,
    });
  }, [roomId]);

  const sendAudioChunk = useCallback(
    (data: ArrayBuffer, sequence: number): void => {
      const socket = socketRef.current;

      if (
        !socket?.connected ||
        !joinedRef.current ||
        !aiListenerActiveRef.current ||
        mutedRef.current
      ) {
        return;
      }

      socket.emit("audio-chunk", {
        roomId,
        sequence,
        sampleRate: 16000,
        channels: 1,
        format: "pcm16le",
        data,
        capturedAt: Date.now(),
      });
    },
    [roomId],
  );

  const sendTextPrompt = useCallback(
    (text: string): void => {
      const trimmed = text.trim();
      const socket = socketRef.current;

      if (!trimmed || !socket?.connected || !joinedRef.current) {
        return;
      }

      socket.emit("text-prompt", { roomId, text: trimmed });
    },
    [roomId],
  );

  const restoreDesign = useCallback(
    (html: string, changeSummary?: string): void => {
      const socket = socketRef.current;

      if (!html.trim() || !socket?.connected || !joinedRef.current) {
        return;
      }

      socket.emit("restore-design", { roomId, html, changeSummary });
    },
    [roomId],
  );

  const leave = useCallback((): void => {
    leavingRef.current = true;
    const socket = socketRef.current;

    if (socket) {
      if (socket.connected && joinedRef.current) {
        socket.emit("leave-room", { roomId });
      }

      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    }

    joinedRef.current = false;
    closeAllPeers();
    setParticipants([]);
    setSelfSocketId(null);
    setConnectionState("idle");
    setAgentSpeaking(false);

    if (agentSpeakingTimerRef.current !== null) {
      window.clearTimeout(agentSpeakingTimerRef.current);
      agentSpeakingTimerRef.current = null;
    }

    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => undefined);
      audioContextRef.current = null;
      zeroGainRef.current = null;
    }
  }, [closeAllPeers, roomId]);

  return {
    connectionState,
    participants,
    remoteStreams,
    audioLevels,
    selfSocketId,
    isMuted,
    toggleMute,
    aiListenerActive,
    toggleAiListener,
    agentSpeaking,
    specUpdate,
    designUpdate,
    designStatus,
    transcripts,
    error,
    leave,
    sendAudioChunk,
    sendTextPrompt,
    restoreDesign,
  };
}
