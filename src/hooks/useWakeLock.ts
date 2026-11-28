"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

export interface UseWakeLockResult {
  isSupported: boolean;
  isActive: boolean;
  enabled: boolean;
  toggle: () => void;
}

const emptySubscribe = () => () => {};

function getWakeLockSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "wakeLock" in navigator &&
    typeof navigator.wakeLock?.request === "function"
  );
}

/**
 * Keeps the mobile screen awake via the Screen Wake Lock API while `active`
 * is true. Automatically re-acquires when the user returns to the tab/app,
 * and degrades gracefully on unsupported browsers.
 */
export function useWakeLock(active: boolean): UseWakeLockResult {
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    getWakeLockSupported,
    () => false,
  );

  const [enabled, setEnabled] = useState(true);
  const [isActive, setIsActive] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const shouldLock = active && enabled && isSupported;

  useEffect(() => {
    if (!shouldLock) {
      const existing = sentinelRef.current;
      sentinelRef.current = null;
      if (existing && !existing.released) {
        void existing.release().catch(() => {});
      }
      return;
    }

    let cancelled = false;

    const handleRelease = () => {
      if (!cancelled) {
        setIsActive(false);
      }
    };

    async function acquire() {
      if (cancelled || document.visibilityState !== "visible") return;
      if (sentinelRef.current && !sentinelRef.current.released) return;

      try {
        const sentinel = await navigator.wakeLock.request("screen");

        if (cancelled) {
          void sentinel.release().catch(() => {});
          return;
        }

        sentinelRef.current = sentinel;
        sentinel.addEventListener("release", handleRelease);
        setIsActive(true);
      } catch {
        // Browser denied wake lock (e.g. low battery mode); degrade gracefully
        if (!cancelled) {
          setIsActive(false);
        }
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current) {
        current.removeEventListener("release", handleRelease);
        if (!current.released) {
          void current.release().catch(() => {});
        }
      }
      setIsActive(false);
    };
  }, [shouldLock]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      if (!next) {
        setIsActive(false);
      }
      return next;
    });
  }, []);

  return {
    isSupported,
    isActive: shouldLock && isActive,
    enabled,
    toggle,
  };
}
