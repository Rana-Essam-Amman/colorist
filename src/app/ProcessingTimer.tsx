import { useEffect, useRef, useState } from "react";
import {
  acknowledgeProcessingCheck,
  advanceProcessingTimer,
  createIdleProcessingTimer,
  dismissProcessingTimerAlarm,
  finishProcessingEarly,
  formatProcessingTime,
  pauseProcessingTimer,
  resetProcessingTimer,
  resumeProcessingTimer,
  startProcessingTimer
} from "../domain/timer/processing-timer.js";

export default function ProcessingTimer({
  durationMinutes,
  hasIntermediateCheck
}: {
  durationMinutes: number;
  hasIntermediateCheck: boolean;
}) {
  const [timer, setTimer] = useState(() => createIdleProcessingTimer(durationMinutes, hasIntermediateCheck));
  const audioRef = useRef<AudioContext | null>(null);
  const previousStatus = useRef(timer.status);

  function prepareAudio() {
    if (typeof window === "undefined" || !window.AudioContext) return;
    audioRef.current ??= new window.AudioContext();
    void audioRef.current.resume().catch(() => undefined);
  }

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

  useEffect(() => {
    if (timer.status !== "running") return;
    const interval = window.setInterval(() => {
      setTimer((current) => advanceProcessingTimer(current, Date.now()));
    }, 250);
    return () => window.clearInterval(interval);
  }, [timer.status]);

  useEffect(() => {
    if (timer.status === "check_due" && previousStatus.current !== "check_due") {
      vibrate([120, 80, 120]);
      if (audioRef.current?.state === "suspended") {
        void audioRef.current.resume().then(() => playTone(620, 220)).catch(() => undefined);
      } else {
        playTone(620, 220);
      }
    }
    previousStatus.current = timer.status;
  }, [timer.status]);

  useEffect(() => {
    if (timer.status !== "finished" || timer.alarmDismissed) return;
    const ring = () => {
      if (audioRef.current?.state === "suspended") {
        void audioRef.current.resume().then(() => playTone(880, 520)).catch(() => undefined);
      } else {
        playTone(880, 520);
      }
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

  const active = ["running", "paused", "check_due"].includes(timer.status);
  const start = () => {
    prepareAudio();
    setTimer((current) => startProcessingTimer(current, Date.now()));
  };
  const reset = () => {
    vibrate(0);
    setTimer(resetProcessingTimer(timer));
  };
  const dismissAlarm = () => {
    vibrate(0);
    setTimer((current) => dismissProcessingTimerAlarm(current));
  };

  return <section className="processing-timer" data-testid="processing-timer" aria-label="مؤقت وقت الصبغة">
    {timer.status === "idle" && <button type="button" className="primary-button processing-timer-start" onClick={start}>
      تم وضع الصبغة - Start Timer
    </button>}
    {timer.status !== "idle" && <>
      <div className="processing-timer-clock" aria-live="off">
        <span>الوقت المتبقي</span>
        <strong data-testid="processing-time">{formatProcessingTime(timer.remainingSeconds)}</strong>
      </div>
      {timer.status === "check_due" && <div className="processing-timer-alert check" role="alert" aria-live="assertive">
        <strong>Check Please - افحصي اللون هسا</strong>
        <button type="button" className="primary-button" onClick={() => setTimer((current) => acknowledgeProcessingCheck(current, Date.now()))}>
          تم الفحص
        </button>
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
        {timer.status === "running" && <button type="button" className="secondary-button" onClick={() => setTimer((current) => pauseProcessingTimer(current, Date.now()))}>إيقاف مؤقت Pause</button>}
        {timer.status === "paused" && <button type="button" className="primary-button" onClick={() => setTimer((current) => resumeProcessingTimer(current, Date.now()))}>استئناف Resume</button>}
        {active && <button type="button" className="secondary-button" onClick={() => setTimer((current) => finishProcessingEarly(current))}>إنهاء مبكر Finish</button>}
        <button type="button" className="secondary-button" onClick={reset}>إعادة Reset</button>
      </div>
    </>}
    <p className="processing-timer-note">يبقى العدّ مستمراً عند التنقل داخل مساحة العمل ما دامت الصفحة مفتوحة. قد يقيّد نظام الهاتف الصوت والاهتزاز عند تعليق التطبيق أو تفعيل الصامت.</p>
  </section>;
}
