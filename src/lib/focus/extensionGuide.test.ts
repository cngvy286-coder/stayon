import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { EXTENSION_GUIDE_PATH, EXTENSION_GUIDE_URL } from "./extensionGuide";

const root = path.resolve(__dirname, "../../..");
const guideFile = path.join(root, EXTENSION_GUIDE_PATH);

/** GitHub's heading anchor: lowercase, drop punctuation, spaces become hyphens. */
function githubSlug(heading: string) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-");
}

describe("extension install guide", () => {
  it("links to a guide that exists in the repo", () => {
    expect(existsSync(guideFile)).toBe(true);
    expect(EXTENSION_GUIDE_URL).toMatch(
      /^https:\/\/github\.com\/.+\/blob\/main\/docs\/extension\.md$/,
    );
  });

  it("only links to sections and files that exist", () => {
    const guide = readFileSync(guideFile, "utf8");
    const anchors = new Set(
      [...guide.matchAll(/^#{2,3} (.+)$/gm)].map((match) => githubSlug(match[1])),
    );

    for (const [, target] of guide.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (target.startsWith("http")) continue;
      const [file, hash] = target.split("#");
      if (file) expect(existsSync(path.resolve(path.dirname(guideFile), file)), target).toBe(true);
      if (hash && !file) expect(anchors, target).toContain(hash);
    }
  });

  it("names the commands and folders the build really uses", () => {
    const guide = readFileSync(guideFile, "utf8");
    const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts["build:extension"]).toBeDefined();
    expect(guide).toContain("npm run build:extension");
    expect(guide).toContain("extension/dist");
    expect(guide).not.toMatch(/sb_secret_[A-Za-z0-9]/);
  });
});
