import { useEffect, useState } from "react";
import { useProcessingTimerAudio } from "./useProcessingTimerAudio.js";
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
  const { prepareAudio, vibrate } = useProcessingTimerAudio(timer.status, timer.alarmDismissed);

  useEffect(() => {
    if (timer.status !== "running") return;
    const interval = window.setInterval(() => setTimer((current) => advanceProcessingTimer(current, Date.now())), 250);
    return () => window.clearInterval(interval);
  }, [timer.status]);

  useEffect(() => {
    if (!autoResumeAfterCheck || timer.status !== "check_due") return;
    const timeout = window.setTimeout(() => {
      setTimer((current) => acknowledgeProcessingCheck({ ...current, remainingSeconds: Math.max(0, current.remainingSeconds - 8) }, Date.now()));
    }, 8_000);
    return () => window.clearTimeout(timeout);
  }, [autoResumeAfterCheck, timer.status]);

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
