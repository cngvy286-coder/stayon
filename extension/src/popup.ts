import { APP_URL } from "./config";
import type { Request, Response } from "./messages";
import type { Status } from "./sync";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function send(request: Request): Promise<Response> {
  return chrome.runtime.sendMessage(request);
}

function showError(message: string | null) {
  const box = $("error");
  box.textContent = message ?? "";
  box.hidden = !message;
}

function formatLastSync(time: number | null): string {
  if (!time) return "Chưa đồng bộ";
  const minutes = Math.round((Date.now() - time) / 60_000);
  return minutes < 1 ? "Vừa đồng bộ" : `Đồng bộ ${minutes} phút trước`;
}

function render(status: Status) {
  $("signin").hidden = status.signedIn;
  $("signed-in").hidden = !status.signedIn;
  if (!status.signedIn) return;

  $("who").textContent = status.email ?? "";
  $("rules-count").textContent = `${status.rulesCount} luật đang bật`;
  $("last-sync").textContent = formatLastSync(status.lastSyncAt);
  if (status.lastError) showError(status.lastError);

  const list = $("active");
  list.replaceChildren(
    ...status.activeBlocks.map((block) => {
      const item = document.createElement("li");
      const domain = document.createElement("span");
      domain.textContent = block.domain;
      const until = document.createElement("span");
      until.className = "badge";
      until.textContent = `đến ${block.until}`;
      item.append(domain, until);
      return item;
    }),
  );
  $("none-active").hidden = status.activeBlocks.length > 0;
}

async function run(request: Request, button?: HTMLButtonElement) {
  showError(null);
  if (button) button.disabled = true;
  try {
    const response = await send(request);
    if (!response.ok) showError(response.error);
    render(response.status);
  } finally {
    if (button) button.disabled = false;
  }
}

$("signin").addEventListener("submit", (event) => {
  event.preventDefault();
  const email = $<HTMLInputElement>("email").value;
  const password = $<HTMLInputElement>("password").value;
  void run({ type: "signIn", email, password }, $<HTMLButtonElement>("signin-button")).then(() => {
    $<HTMLInputElement>("password").value = "";
  });
});

$("sync").addEventListener("click", (event) => {
  void run({ type: "sync" }, event.currentTarget as HTMLButtonElement);
});

$("signout").addEventListener("click", (event) => {
  void run({ type: "signOut" }, event.currentTarget as HTMLButtonElement);
});

$<HTMLAnchorElement>("open-focus").href = `${APP_URL}/focus`;

// Opening the popup fetches the latest rules (signed out: just shows the sign-in form).
void run({ type: "sync" });
