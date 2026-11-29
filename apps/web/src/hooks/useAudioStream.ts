"use client";

import { useEffect, useRef, useState } from "react";
import { PCM_INPUT_SAMPLE_RATE } from "@callcraft/shared";

export type PcmChunkHandler = (
  chunk: ArrayBuffer,
  sequence: number,
) => void;

interface UseAudioStreamOptions {
  enabled: boolean;
  onPcmChunk?: PcmChunkHandler;
}

interface UseAudioStreamResult {
  stream: MediaStream | null;
  level: number;
  isReady: boolean;
  error: string | null;
}

function computeRms(samples: Float32Array): number {
  let sum = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const value = samples[i] ?? 0;
    sum += value * value;
  }

  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return Math.min(1, rms * 4);
}

/**
 * Converts float samples to mono 16-bit PCM. A box filter over each output
 * window acts as a cheap anti-aliasing low-pass before decimation.
 */
export function downsampleToPcm16(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate: number = PCM_INPUT_SAMPLE_RATE,
): Int16Array {
  if (input.length === 0 || inputSampleRate <= 0) {
    return new Int16Array(0);
  }

  const ratio = inputSampleRate / targetSampleRate;

  if (ratio <= 1) {
    const pcm = new Int16Array(input.length);

    for (let i = 0; i < input.length; i += 1) {
      const sample = Math.max(-1, Math.min(1, input[i] ?? 0));
      pcm[i] = Math.round(sample * 0x7fff);
    }

    return pcm;
  }

  const outputLength = Math.floor(input.length / ratio);
  const output = new Int16Array(outputLength);

  for (let i = 0; i < outputLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;

    for (let j = start; j < end; j += 1) {
      sum += input[j] ?? 0;
      count += 1;
    }

    const sample = count > 0 ? sum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    output[i] = Math.round(clamped * 0x7fff);
  }

  return output;
}

/**
 * Captures the microphone, exposes a smoothed level for the active-speaker
 * glow, and emits 16 kHz mono PCM16 chunks for the AI bridge.
 *
 * A ScriptProcessorNode is used instead of an AudioWorklet so the scaffold has
 * no extra static asset to serve. The processor output is zeroed, which keeps
 * the microphone from looping back through the speakers.
 */
export function useAudioStream({
  enabled,
  onPcmChunk,
}: UseAudioStreamOptions): UseAudioStreamResult {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [level, setLevel] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chunkHandlerRef = useRef<PcmChunkHandler | undefined>(onPcmChunk);
  const sequenceRef = useRef(0);

  useEffect(() => {
    chunkHandlerRef.current = onPcmChunk;
  }, [onPcmChunk]);

  useEffect(() => {
    if (!enabled) {
      setStream(null);
      setLevel(0);
      setIsReady(false);
      setError(null);
      return;
    }

    let cancelled = false;
    let mediaStream: MediaStream | null = null;
    let audioContext: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let processor: ScriptProcessorNode | null = null;
    let lastLevelUpdate = 0;

    async function start(): Promise<void> {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setError("Microphone capture is not supported in this browser.");
        setIsReady(true);
        return;
      }

      try {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });

        if (cancelled) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }

        mediaStream = media;
        setStream(media);

        const AudioContextCtor =
          window.AudioContext ??
          (
            window as Window & {
              webkitAudioContext?: typeof AudioContext;
            }
          ).webkitAudioContext;

        if (!AudioContextCtor) {
          setError("The Web Audio API is not supported in this browser.");
          setIsReady(true);
          return;
        }

        audioContext = new AudioContextCtor();
        await audioContext.resume().catch(() => undefined);

        source = audioContext.createMediaStreamSource(media);
        processor = audioContext.createScriptProcessor(2048, 1, 1);

        processor.onaudioprocess = (event) => {
          const input = event.inputBuffer.getChannelData(0);
          const output = event.outputBuffer.getChannelData(0);
          output.fill(0);

          const now = performance.now();

          if (now - lastLevelUpdate > 80) {
            lastLevelUpdate = now;
            const measured = computeRms(input);
            setLevel((previous) =>
              Math.max(measured, previous * 0.7),
            );
          }

          const sink = chunkHandlerRef.current;

          if (!sink) {
            return;
          }

          const pcm = downsampleToPcm16(
            input,
            audioContext?.sampleRate ?? 48000,
          );

          if (pcm.length > 0) {
            sink(pcm.buffer as ArrayBuffer, sequenceRef.current);
            sequenceRef.current += 1;
          }
        };

        source.connect(processor);
        processor.connect(audioContext.destination);
        setIsReady(true);
      } catch (caught) {
        if (cancelled) {
          return;
        }

        const denied =
          caught instanceof DOMException &&
          (caught.name === "NotAllowedError" ||
            caught.name === "SecurityError");

        setError(
          denied
            ? "Microphone permission was denied. You can still listen and read the live spec."
            : "Could not access your microphone. Check your device and browser settings.",
        );
        setLevel(0);
        setIsReady(true);
      }
    }

    setIsReady(false);
    setError(null);
    void start();

    return () => {
      cancelled = true;

      if (processor) {
        processor.disconnect();
        processor.onaudioprocess = null;
      }

      if (source) {
        source.disconnect();
      }

      if (audioContext) {
        void audioContext.close().catch(() => undefined);
      }

      if (mediaStream) {
        mediaStream.getTracks().forEach((track) => track.stop());
      }

      setStream(null);
      setLevel(0);
      setIsReady(false);
    };
  }, [enabled]);

  return { stream, level, isReady, error };
}
