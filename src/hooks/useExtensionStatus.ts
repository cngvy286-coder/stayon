"use client";

import { useEffect, useState } from "react";

import { pingExtension, readExtensionPong } from "@/lib/focus/extensionSignal";

export type ExtensionStatus = "checking" | "installed" | "missing";

/** How long to wait for the extension's answer before showing the install banner. */
export const EXTENSION_CHECK_MS = 800;

/**
 * Whether the STAYON Focus extension runs in this browser: asks once when mounted.
 * A late answer still switches to "installed".
 */
export function useExtensionStatus(timeoutMs = EXTENSION_CHECK_MS): ExtensionStatus {
  const [status, setStatus] = useState<ExtensionStatus>("checking");

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      if (readExtensionPong(event.data)) setStatus("installed");
    };
    window.addEventListener("message", onMessage);
    const timer = setTimeout(
      () => setStatus((current) => (current === "checking" ? "missing" : current)),
      timeoutMs,
    );
    pingExtension();
    return () => {
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
    };
  }, [timeoutMs]);

  return status;
}
