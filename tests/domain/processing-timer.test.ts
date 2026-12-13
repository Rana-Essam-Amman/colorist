import { describe, expect, it } from "vitest";
import {
  advanceProcessingTimer,
  createIdleProcessingTimer,
  hasIntermediateCheck,
  startProcessingTimer
} from "../../src/domain/timer/processing-timer.js";
import {
  acknowledgeProcessingCheck,
  dismissProcessingTimerAlarm,
  formatProcessingTime
} from "../../src/domain/timer/processing-timer-controls.js";

describe("salon processing timer", () => {
  it("starts from the formula development time", () => {
    const idle = createIdleProcessingTimer(35, false);
    const running = startProcessingTimer(idle, 1_000);

    expect(running.status).toBe("running");
    expect(running.remainingSeconds).toBe(2_100);
    expect(formatProcessingTime(running.remainingSeconds)).toBe("35:00");
    expect(advanceProcessingTimer(running, 2_000).remainingSeconds).toBe(2_099);
  });

  it("pauses at the midpoint Check Please and resumes after acknowledgement", () => {
    const idle = createIdleProcessingTimer(35, true);
    const running = startProcessingTimer(idle, 0);
    const beforeCheck = advanceProcessingTimer(running, 1_049_000);
    const checkDue = advanceProcessingTimer(running, 1_050_000);

    expect(beforeCheck.status).toBe("running");
    expect(checkDue.status).toBe("check_due");
    expect(checkDue.remainingSeconds).toBe(1_050);

    const resumed = acknowledgeProcessingCheck(checkDue, 1_050_000);
    expect(resumed.status).toBe("running");
    expect(advanceProcessingTimer(resumed, 2_100_000).status).toBe("finished");
  });

  it("raises the finish alarm state until staff dismisses it", () => {
    const running = startProcessingTimer(createIdleProcessingTimer(1, false), 0);
    const finished = advanceProcessingTimer(running, 60_000);

    expect(finished.status).toBe("finished");
    expect(finished.alarmDismissed).toBe(false);
    expect(dismissProcessingTimerAlarm(finished).alarmDismissed).toBe(true);
  });

  it("recognizes only an explicit intermediate check phase", () => {
    expect(hasIntermediateCheck([{ label: "Grey check", minutes: 17 }])).toBe(true);
    expect(hasIntermediateCheck([{ label: "Moda processing", minutes: 35 }])).toBe(false);
  });
});
