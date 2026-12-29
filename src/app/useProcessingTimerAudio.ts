import { useEffect, useRef } from "react";
import type { ProcessingTimerStatus } from "../domain/timer/processing-timer.js";

export function useProcessingTimerAudio(status: ProcessingTimerStatus, alarmDismissed: boolean) {
  const audioRef = useRef<AudioContext | null>(null);

  function playTone(frequency: number, durationMs: number) {
    const context = audioRef.current;
    if (!context || context.state === "closed") return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const startAt = context.currentTime;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(0.12, startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationMs / 1000);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + durationMs / 1000 + 0.03);
  }

  function vibrate(pattern: number | number[]) {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  }

  function prepareAudio() {
    if (typeof window === "undefined" || !window.AudioContext) return;
    audioRef.current ??= new window.AudioContext();
    void audioRef.current.resume().catch(() => undefined);
  }

  useEffect(() => {
    if (status !== "check_due") return;
    vibrate([120, 80, 120]);
    if (audioRef.current?.state === "suspended") {
      void audioRef.current.resume().then(() => playTone(620, 220)).catch(() => undefined);
    } else playTone(620, 220);
  }, [status]);

  useEffect(() => {
    if (status !== "finished" || alarmDismissed) return;
    const ring = () => {
      if (audioRef.current?.state === "suspended") {
        void audioRef.current.resume().then(() => playTone(880, 520)).catch(() => undefined);
      } else playTone(880, 520);
      vibrate([350, 120, 350]);
    };
    ring();
    const interval = window.setInterval(ring, 1_300);
    return () => {
      window.clearInterval(interval);
      vibrate(0);
    };
  }, [status, alarmDismissed]);

  useEffect(() => () => {
    if (audioRef.current && audioRef.current.state !== "closed") void audioRef.current.close();
  }, []);

  return { prepareAudio, vibrate };
}
