import { afterEach, describe, expect, it, vi } from "vitest";
import { llmCheck } from "../checks/llm-check.js";
import type { PaperclipConfig } from "../config/schema.js";

const config = { llm: { provider: "claude", apiKey: "fixture-key" } } as unknown as PaperclipConfig;

/** Answers like the Claude API: listing models needs only a valid key, a message needs a served model. */
function claudeApi(keyIsValid: boolean) {
  return vi.fn(async (url: string | URL | Request) => {
    if (!keyIsValid) return new Response("{}", { status: 401 });
    return new Response("{}", { status: String(url).includes("/v1/models") ? 200 : 404 });
  });
}

describe("llmCheck for a Claude key", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("passes a valid key without depending on any one model still being served", async () => {
    const fetch = claudeApi(true);
    vi.stubGlobal("fetch", fetch);

    await expect(llmCheck(config)).resolves.toMatchObject({ status: "pass", message: "Claude API key is valid" });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/models?limit=1");
    expect(new Headers(init.headers).get("x-api-key")).toBe("fixture-key");
    expect(init.body).toBeUndefined();
  });

  it("fails an invalid key", async () => {
    vi.stubGlobal("fetch", claudeApi(false));
    await expect(llmCheck(config)).resolves.toMatchObject({ status: "fail" });
  });
});
