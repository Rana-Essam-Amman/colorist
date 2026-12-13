export type ProcessingTimerStatus =
  | "idle"
  | "running"
  | "paused"
  | "check_due"
  | "finished"
  | "finished_early";

export type ProcessingTimerState = {
  durationSeconds: number;
  remainingSeconds: number;
  status: ProcessingTimerStatus;
  deadlineAtMs: number | null;
  checkAtElapsedSeconds: number | null;
  checkAcknowledged: boolean;
  alarmDismissed: boolean;
};

export type ProcessingPhase = { label: string; minutes: number };

export function hasIntermediateCheck(phases: readonly ProcessingPhase[]): boolean {
  return phases.some((phase) => /check|inspect|فحص/i.test(phase.label));
}

export function createIdleProcessingTimer(
  durationMinutes: number,
  checkAfterMinutes: number | null
): ProcessingTimerState {
  const durationSeconds = Number.isFinite(durationMinutes) && durationMinutes > 0
    ? Math.floor(durationMinutes * 60) : 0;
  const requestedCheckSeconds = checkAfterMinutes !== null &&
    Number.isFinite(checkAfterMinutes) && checkAfterMinutes > 0
    ? Math.floor(checkAfterMinutes * 60) : null;
  const checkAtElapsedSeconds = requestedCheckSeconds !== null &&
    requestedCheckSeconds <= durationSeconds && durationSeconds > 1
    ? requestedCheckSeconds : null;
  return {
    durationSeconds, remainingSeconds: durationSeconds, status: "idle", deadlineAtMs: null,
    checkAtElapsedSeconds, checkAcknowledged: checkAtElapsedSeconds === null, alarmDismissed: false
  };
}

export function startProcessingTimer(state: ProcessingTimerState, now: number): ProcessingTimerState {
  if (state.durationSeconds <= 0 || state.remainingSeconds <= 0) return state;
  return { ...state, status: "running", deadlineAtMs: now + state.remainingSeconds * 1000 };
}

export function advanceProcessingTimer(state: ProcessingTimerState, now: number): ProcessingTimerState {
  if (state.status !== "running" || state.deadlineAtMs === null) return state;
  const remainingSeconds = Math.max(0, Math.ceil((state.deadlineAtMs - now) / 1000));
  const elapsedSeconds = state.durationSeconds - remainingSeconds;
  if (state.checkAtElapsedSeconds !== null && !state.checkAcknowledged && elapsedSeconds >= state.checkAtElapsedSeconds) {
    return { ...state, status: "check_due", remainingSeconds: state.durationSeconds - state.checkAtElapsedSeconds, deadlineAtMs: null };
  }
  if (remainingSeconds === 0) return { ...state, status: "finished", remainingSeconds: 0, deadlineAtMs: null };
  return { ...state, remainingSeconds };
}
