import { answerPing, relayRulesChanged } from "./relay";

/**
 * Content script on the STAYON site only:
 * - forwards "rules changed" from the page to the background (instant sync)
 * - answers the page's "is the extension here?" ping (hides the install banner)
 */
window.addEventListener("message", (event) => {
  relayRulesChanged(event, window, () => {
    try {
      // The promise rejects if the background is restarting; the 5-minute sync covers that.
      chrome.runtime.sendMessage({ type: "sync" }).catch(() => {});
    } catch {
      // The extension was reloaded and this old content script lost its connection.
    }
  });

  answerPing(event, window, chrome.runtime.getManifest().version, (pong) =>
    window.postMessage(pong, window.location.origin),
  );
});
