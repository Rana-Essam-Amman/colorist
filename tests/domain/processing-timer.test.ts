import { describe, expect, it } from "vitest";
import {
  advanceProcessingTimer,
  createIdleProcessingTimer,
  hasIntermediateCheck,
  startProcessingTimer
} from "../../src/domain/timer/processing-timer.js";
import { deriveFormulaCheckStage } from "../../src/domain/timer/check-stage.js";
import {
  acknowledgeProcessingCheck,
  dismissProcessingTimerAlarm,
  formatProcessingTime
} from "../../src/domain/timer/processing-timer-controls.js";

const ordinarySignals = {
  greyPercentages: [0, 0, 0],
  greyCoverageBands: ["0-40", "0-40", "0-40"] as const,
  rootsLevel: 6,
  endsLevel: 6,
  rootsShadeCode: "6/0",
  endsShadeCode: "6/0",
  porosities: ["medium", "medium", "medium"] as const
};

describe("formula check stage", () => {
  it("requires a grey-coverage check for high grey and leaves an ordinary formula unchecked", () => {
    const highGrey = deriveFormulaCheckStage({
      ...ordinarySignals,
      greyPercentages: [60, 60, 60],
      greyCoverageBands: ["41-70", "41-70", "41-70"]
    }, 35);
    const ordinary = deriveFormulaCheckStage(ordinarySignals, 35);

    expect(highGrey.check_required).toBe(true);
    expect(highGrey.check_message).toContain("افحصي تغطية الشيب");
    expect(highGrey.check_after_minutes).toBe(17);
    expect(ordinary.check_required).toBe(false);
    expect(ordinary.check_after_minutes).toBeNull();
    expect(ordinary.check_message).toBe("");
  });

  it("requires an ends check for a recorded root-to-ends band and a pull check for high porosity", () => {
    const band = deriveFormulaCheckStage({ ...ordinarySignals, endsLevel: 7 }, 35);
    const porous = deriveFormulaCheckStage({
      ...ordinarySignals,
      porosities: ["low", "high", "medium"]
    }, 35);

    expect(band.check_message).toContain("افحصي لون الأطراف");
    expect(porous.check_message).toContain("افحصي سحب اللون");
  });
});

describe("salon processing timer", () => {
  it("starts from the formula development time", () => {
    const idle = createIdleProcessingTimer(35, null);
    const running = startProcessingTimer(idle, 1_000);

    expect(running.status).toBe("running");
    expect(running.remainingSeconds).toBe(2_100);
    expect(formatProcessingTime(running.remainingSeconds)).toBe("35:00");
    expect(advanceProcessingTimer(running, 2_000).remainingSeconds).toBe(2_099);
  });

  it("raises Check Please at check_after_minutes and resumes after acknowledgement", () => {
    const idle = createIdleProcessingTimer(35, 17);
    const running = startProcessingTimer(idle, 0);
    const beforeCheck = advanceProcessingTimer(running, 1_019_000);
    const checkDue = advanceProcessingTimer(running, 1_020_000);

    expect(beforeCheck.status).toBe("running");
    expect(checkDue.status).toBe("check_due");
    expect(checkDue.remainingSeconds).toBe(1_080);

    const resumed = acknowledgeProcessingCheck(checkDue, 1_020_000);
    expect(resumed.status).toBe("running");
    expect(advanceProcessingTimer(resumed, 2_100_000).status).toBe("finished");
  });

  it("raises the finish alarm state until staff dismisses it", () => {
    const running = startProcessingTimer(createIdleProcessingTimer(1, null), 0);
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
