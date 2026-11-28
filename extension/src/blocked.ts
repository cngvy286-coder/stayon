import { APP_URL } from "./config";

const params = new URLSearchParams(location.search);
const domain = params.get("domain") ?? "";
const until = params.get("until");

const domainEl = document.getElementById("domain") as HTMLElement;
domainEl.textContent = domain;
domainEl.hidden = !domain;

if (until) {
  (document.getElementById("until") as HTMLElement).textContent =
    `Trang này bị chặn tới ${until} theo luật tập trung của bạn.`;
}

(document.getElementById("open-app") as HTMLAnchorElement).href = `${APP_URL}/dashboard`;

document.getElementById("back")?.addEventListener("click", () => {
  // The blocked page replaced a navigation; going back returns to the previous page if any.
  if (history.length > 1) history.back();
  // No previous page (e.g. a new tab): replace the blocked page with the STAYON dashboard.
  else location.replace(`${APP_URL}/dashboard`);
});
