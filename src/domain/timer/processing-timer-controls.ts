import { advanceProcessingTimer, type ProcessingTimerState } from "./processing-timer.js";

export function pauseProcessingTimer(state: ProcessingTimerState, now: number): ProcessingTimerState {
  const current = advanceProcessingTimer(state, now);
  return current.status === "running" ? { ...current, status: "paused", deadlineAtMs: null } : current;
}

export function resumeProcessingTimer(state: ProcessingTimerState, now: number): ProcessingTimerState {
  if (state.status !== "paused" || state.remainingSeconds <= 0) return state;
  return { ...state, status: "running", deadlineAtMs: now + state.remainingSeconds * 1000 };
}

export function acknowledgeProcessingCheck(state: ProcessingTimerState, now: number): ProcessingTimerState {
  if (state.status !== "check_due") return state;
  return { ...state, status: "running", checkAcknowledged: true, deadlineAtMs: now + state.remainingSeconds * 1000 };
}

export function finishProcessingEarly(state: ProcessingTimerState): ProcessingTimerState {
  if (state.status === "idle" || state.status === "finished" || state.status === "finished_early") return state;
  return { ...state, status: "finished_early", deadlineAtMs: null, alarmDismissed: true };
}

export function dismissProcessingTimerAlarm(state: ProcessingTimerState): ProcessingTimerState {
  return state.status === "finished" ? { ...state, alarmDismissed: true } : state;
}

export function resetProcessingTimer(state: ProcessingTimerState): ProcessingTimerState {
  return {
    ...state,
    remainingSeconds: state.durationSeconds,
    status: "idle",
    deadlineAtMs: null,
    checkAcknowledged: state.checkAtElapsedSeconds === null,
    alarmDismissed: false
  };
}

export function formatProcessingTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}
