import { relayRulesChanged } from "./relay";

/** Content script on the STAYON site: forwards "rules changed" from the page to the background. */
window.addEventListener("message", (event) => {
  relayRulesChanged(event, window, () => {
    try {
      // The promise rejects if the background is restarting; the 5-minute sync covers that.
      chrome.runtime.sendMessage({ type: "sync" }).catch(() => {});
    } catch {
      // The extension was reloaded and this old content script lost its connection.
    }
  });
});
