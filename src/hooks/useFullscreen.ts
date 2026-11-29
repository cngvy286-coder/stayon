"use client";

import { type RefObject, useCallback, useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

function noopSubscribe() {
  return () => {};
}

/**
 * Full-screen mode for one element (Fullscreen API).
 * `supported` is false where pages can't go full screen, e.g. Safari on iPhone.
 */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const supported = useSyncExternalStore(
    noopSubscribe,
    () => document.fullscreenEnabled === true,
    () => false,
  );
  const isFullscreen = useSyncExternalStore(
    subscribe,
    () => Boolean(document.fullscreenElement),
    () => false,
  );

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await ref.current?.requestFullscreen();
    } catch {
      // The browser refused (e.g. not triggered by a click); stay as we are.
    }
  }, [ref]);

  return { supported, isFullscreen, toggle };
}
