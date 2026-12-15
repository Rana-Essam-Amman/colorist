import { useEffect, useRef, useState } from "react";
import {
  advanceProcessingTimer,
  createIdleProcessingTimer,
  startProcessingTimer
} from "../domain/timer/processing-timer.js";
import {
  acknowledgeProcessingCheck,
  dismissProcessingTimerAlarm,
  finishProcessingEarly,
  pauseProcessingTimer,
  resetProcessingTimer,
  resumeProcessingTimer
} from "../domain/timer/processing-timer-controls.js";

export function useProcessingTimer(durationMinutes: number, checkAfterMinutes: number | null, autoResumeAfterCheck = false) {
  const [timer, setTimer] = useState(() => createIdleProcessingTimer(durationMinutes, checkAfterMinutes));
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
    if (timer.status !== "running") return;
    const interval = window.setInterval(() => setTimer((current) => advanceProcessingTimer(current, Date.now())), 250);
    return () => window.clearInterval(interval);
  }, [timer.status]);

  useEffect(() => {
    if (!autoResumeAfterCheck || timer.status !== "check_due") return;
    const timeout = window.setTimeout(() => {
      setTimer((current) => acknowledgeProcessingCheck(current, Date.now()));
    }, 8_000);
    return () => window.clearTimeout(timeout);
  }, [autoResumeAfterCheck, timer.status]);

  useEffect(() => {
    if (timer.status !== "check_due") return;
    vibrate([120, 80, 120]);
    if (audioRef.current?.state === "suspended") {
      void audioRef.current.resume().then(() => playTone(620, 220)).catch(() => undefined);
    } else playTone(620, 220);
  }, [timer.status]);

  useEffect(() => {
    if (timer.status !== "finished" || timer.alarmDismissed) return;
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
  }, [timer.status, timer.alarmDismissed]);

  useEffect(() => () => {
    if (audioRef.current && audioRef.current.state !== "closed") void audioRef.current.close();
  }, []);

  return {
    timer,
    start: () => {
      prepareAudio();
      setTimer((current) => startProcessingTimer(current, Date.now()));
    },
    pause: () => setTimer((current) => pauseProcessingTimer(current, Date.now())),
    resume: () => setTimer((current) => resumeProcessingTimer(current, Date.now())),
    acknowledgeCheck: () => setTimer((current) => acknowledgeProcessingCheck(current, Date.now())),
    finishEarly: () => setTimer((current) => finishProcessingEarly(current)),
    reset: () => {
      vibrate(0);
      setTimer((current) => resetProcessingTimer(current));
    },
    dismissAlarm: () => {
      vibrate(0);
      setTimer((current) => dismissProcessingTimerAlarm(current));
    }
  };
}
