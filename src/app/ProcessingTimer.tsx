import { useEffect } from "react";
import type { ProcessingTimerStatus } from "../domain/timer/processing-timer.js";
import { formatProcessingTime } from "../domain/timer/processing-timer-controls.js";
import { useProcessingTimer } from "./useProcessingTimer.js";

export default function ProcessingTimer({
  durationMinutes,
  checkAfterMinutes,
  checkMessage,
  startLabel = "تم وضع الصبغة - Start Timer",
  autoResumeAfterCheck = false,
  onStatusChange
}: {
  durationMinutes: number;
  checkAfterMinutes: number | null;
  checkMessage: string;
  startLabel?: string;
  autoResumeAfterCheck?: boolean;
  onStatusChange?: (event: {
    status: ProcessingTimerStatus;
    remainingSeconds: number;
    checkAcknowledged: boolean;
  }) => void;
}) {
  const { timer, start, pause, resume, acknowledgeCheck, finishEarly, reset, dismissAlarm } =
    useProcessingTimer(durationMinutes, checkAfterMinutes, autoResumeAfterCheck);
  const active = ["running", "paused", "check_due"].includes(timer.status);

  useEffect(() => {
    if (timer.status === "idle") return;
    onStatusChange?.({
      status: timer.status,
      remainingSeconds: timer.remainingSeconds,
      checkAcknowledged: timer.checkAcknowledged,
    });
  }, [timer.status]);

  return <section className="processing-timer" data-testid="processing-timer" aria-label="مؤقت وقت الصبغة">
    {timer.status === "idle" && <button type="button" className="primary-button processing-timer-start" onClick={start}>
      {startLabel}
    </button>}
    {timer.status !== "idle" && <>
      <div className="processing-timer-clock" aria-live="off">
        <span>الوقت المتبقي</span>
        <strong data-testid="processing-time">{formatProcessingTime(timer.remainingSeconds)}</strong>
      </div>
      {timer.status === "check_due" && <div className="processing-timer-alert check" role="alert" aria-live="assertive">
        <strong>Check Please - افحصي اللون هسا: {checkMessage}</strong>
        {autoResumeAfterCheck && <small>سيكمل المؤقت تلقائياً بعد 8 ثوانٍ.</small>}
        <button type="button" className="primary-button" onClick={acknowledgeCheck}>تم الفحص</button>
      </div>}
      {timer.status === "finished" && <div className="processing-timer-alert finished" role="alert" aria-live="assertive">
        <strong>خلص الوقت - اشطفي</strong>
        {!timer.alarmDismissed && <div className="processing-timer-actions">
          <button type="button" className="primary-button" onClick={dismissAlarm}>تم الشطف</button>
          <button type="button" className="secondary-button" onClick={dismissAlarm}>إيقاف التنبيه</button>
        </div>}
        {timer.alarmDismissed && <span>تم إيقاف التنبيه.</span>}
      </div>}
      {timer.status === "finished_early" && <p className="processing-timer-note">تم إنهاء المؤقت مبكراً.</p>}
      <div className="processing-timer-actions">
        {timer.status === "running" && <button type="button" className="secondary-button" onClick={pause}>إيقاف مؤقت Pause</button>}
        {timer.status === "paused" && <button type="button" className="primary-button" onClick={resume}>استئناف Resume</button>}
        {active && <button type="button" className="secondary-button" onClick={finishEarly}>إنهاء مبكر Finish</button>}
        <button type="button" className="secondary-button" onClick={reset}>إعادة Reset</button>
      </div>
    </>}
    <p className="processing-timer-note">يبقى العدّ مستمراً عند التنقل داخل مساحة العمل ما دامت الصفحة مفتوحة. قد يقيّد نظام الهاتف الصوت والاهتزاز عند تعليق التطبيق أو تفعيل الصامت.</p>
  </section>;
}
