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
  hasCheck: boolean
): ProcessingTimerState {
  const durationSeconds = Number.isFinite(durationMinutes) && durationMinutes > 0
    ? Math.floor(durationMinutes * 60)
    : 0;
  const checkAtElapsedSeconds = hasCheck && durationSeconds > 1
    ? Math.floor(durationSeconds / 2)
    : null;
  return {
    durationSeconds,
    remainingSeconds: durationSeconds,
    status: "idle",
    deadlineAtMs: null,
    checkAtElapsedSeconds,
    checkAcknowledged: checkAtElapsedSeconds === null,
    alarmDismissed: false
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

  if (
    state.checkAtElapsedSeconds !== null &&
    !state.checkAcknowledged &&
    elapsedSeconds >= state.checkAtElapsedSeconds
  ) {
    return {
      ...state,
      status: "check_due",
      remainingSeconds: state.durationSeconds - state.checkAtElapsedSeconds,
      deadlineAtMs: null
    };
  }
  if (remainingSeconds === 0) {
    return { ...state, status: "finished", remainingSeconds: 0, deadlineAtMs: null };
  }
  return { ...state, remainingSeconds };
}

export function pauseProcessingTimer(state: ProcessingTimerState, now: number): ProcessingTimerState {
  const current = advanceProcessingTimer(state, now);
  return current.status === "running"
    ? { ...current, status: "paused", deadlineAtMs: null }
    : current;
}

export function resumeProcessingTimer(state: ProcessingTimerState, now: number): ProcessingTimerState {
  if (state.status !== "paused" || state.remainingSeconds <= 0) return state;
  return { ...state, status: "running", deadlineAtMs: now + state.remainingSeconds * 1000 };
}

export function acknowledgeProcessingCheck(state: ProcessingTimerState, now: number): ProcessingTimerState {
  if (state.status !== "check_due") return state;
  return {
    ...state,
    status: "running",
    checkAcknowledged: true,
    deadlineAtMs: now + state.remainingSeconds * 1000
  };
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
