"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  playCompletionChime,
  playTimerChime,
  unlockTimerAudio,
} from "@/lib/timerSound";

export type TimerStatus = "running" | "paused" | "ringing" | "completing";

export interface CookTimer {
  id: string;
  label: string;
  durationSeconds: number;
  status: TimerStatus;
  endTimeMs: number | null;
  remainingMs: number;
  stepIndex?: number;
}

const COMPLETE_ANIMATION_MS = 480;

export function formatCountdownMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

let timerIdCounter = 0;

export function useCookTimers() {
  const [timers, setTimers] = useState<CookTimer[]>([]);
  const pendingRemovalsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timeouts = pendingRemovalsRef.current;
    return () => {
      timeouts.forEach((timeoutId) => window.clearTimeout(timeoutId));
      timeouts.clear();
    };
  }, []);

  const hasRunning = timers.some((t) => t.status === "running");
  const ringingCount = timers.filter((t) => t.status === "ringing").length;

  // Reconcile running timers against real wall-clock timestamps so background
  // tab throttling never causes drift.
  useEffect(() => {
    if (!hasRunning) return;

    const tick = () => {
      const now = Date.now();

      setTimers((prev) => {
        let changed = false;
        const next = prev.map((timer) => {
          if (timer.status !== "running" || timer.endTimeMs === null) {
            return timer;
          }

          const remainingMs = Math.max(0, timer.endTimeMs - now);
          if (remainingMs === 0) {
            changed = true;
            return {
              ...timer,
              status: "ringing" as const,
              endTimeMs: null,
              remainingMs: 0,
            };
          }

          if (
            Math.ceil(remainingMs / 1000) !==
            Math.ceil(timer.remainingMs / 1000)
          ) {
            changed = true;
          }

          return {
            ...timer,
            remainingMs,
          };
        });

        return changed ? next : prev;
      });
    };

    const interval = window.setInterval(tick, 250);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        tick();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [hasRunning]);

  // Play chime immediately whenever a timer enters ringing state, and repeat
  // gently every 2.5s until completed/dismissed.
  useEffect(() => {
    if (ringingCount === 0) return;

    playTimerChime();
    const chimeInterval = window.setInterval(() => {
      playTimerChime();
    }, 2500);

    return () => {
      window.clearInterval(chimeInterval);
    };
  }, [ringingCount]);

  const startTimer = useCallback(
    (label: string, durationSeconds: number, stepIndex?: number) => {
      const safeSeconds = Math.max(1, Math.round(durationSeconds));
      // Unlock audio synchronously inside the user's tap handler
      unlockTimerAudio();

      setTimers((prev) => {
        // Prevent duplicate timers for the same recipe step
        if (
          stepIndex !== undefined &&
          prev.some(
            (t) => t.stepIndex === stepIndex && t.status !== "completing",
          )
        ) {
          return prev;
        }

        timerIdCounter += 1;
        const now = Date.now();
        const durationMs = safeSeconds * 1000;

        const newTimer: CookTimer = {
          id: `timer-${now}-${timerIdCounter}`,
          label: label.trim() || "Timer",
          durationSeconds: safeSeconds,
          status: "running",
          endTimeMs: now + durationMs,
          remainingMs: durationMs,
          stepIndex,
        };

        return [...prev, newTimer];
      });
    },
    [],
  );

  const pauseTimer = useCallback((id: string) => {
    const now = Date.now();
    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id || timer.status !== "running") return timer;
        const remainingMs = Math.max(0, (timer.endTimeMs ?? now) - now);
        return {
          ...timer,
          status: "paused",
          endTimeMs: null,
          remainingMs,
        };
      }),
    );
  }, []);

  const resumeTimer = useCallback((id: string) => {
    unlockTimerAudio();
    const now = Date.now();
    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id || timer.status !== "paused") return timer;
        const remainingMs = Math.max(1000, timer.remainingMs);
        return {
          ...timer,
          status: "running",
          endTimeMs: now + remainingMs,
          remainingMs,
        };
      }),
    );
  }, []);

  const addMinute = useCallback((id: string) => {
    unlockTimerAudio();
    const now = Date.now();
    const extraMs = 60_000;

    setTimers((prev) =>
      prev.map((timer) => {
        if (timer.id !== id || timer.status === "completing") return timer;

        if (timer.status === "running") {
          const nextEnd = (timer.endTimeMs ?? now) + extraMs;
          return {
            ...timer,
            durationSeconds: timer.durationSeconds + 60,
            endTimeMs: nextEnd,
            remainingMs: Math.max(0, nextEnd - now),
          };
        }

        if (timer.status === "paused") {
          return {
            ...timer,
            durationSeconds: timer.durationSeconds + 60,
            remainingMs: timer.remainingMs + extraMs,
          };
        }

        // Ringing -> add 1 minute and resume running
        return {
          ...timer,
          status: "running",
          durationSeconds: timer.durationSeconds + 60,
          endTimeMs: now + extraMs,
          remainingMs: extraMs,
        };
      }),
    );
  }, []);

  const completeTimer = useCallback((id: string) => {
    unlockTimerAudio();
    playCompletionChime();

    try {
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.vibrate === "function"
      ) {
        navigator.vibrate(40);
      }
    } catch {
      // Ignore haptic errors on unsupported browsers
    }

    setTimers((prev) =>
      prev.map((timer) =>
        timer.id === id
          ? {
              ...timer,
              status: "completing",
              endTimeMs: null,
            }
          : timer,
      ),
    );

    const timeoutId = window.setTimeout(() => {
      pendingRemovalsRef.current.delete(timeoutId);
      setTimers((prev) => prev.filter((timer) => timer.id !== id));
    }, COMPLETE_ANIMATION_MS);

    pendingRemovalsRef.current.add(timeoutId);
  }, []);

  const removeTimer = useCallback((id: string) => {
    setTimers((prev) => prev.filter((timer) => timer.id !== id));
  }, []);

  return {
    timers,
    startTimer,
    pauseTimer,
    resumeTimer,
    addMinute,
    completeTimer,
    removeTimer,
  };
}
