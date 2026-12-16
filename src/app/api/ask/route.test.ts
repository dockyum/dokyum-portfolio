import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  checkRate: vi.fn(),
  answerQuestion: vi.fn(),
}));

vi.mock("@/ask/rate-limit", () => ({
  checkRate: mocks.checkRate,
  createRedisCounterStore: () => ({}),
}));

vi.mock("@/ask/answer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ask/answer")>()),
  answerQuestion: mocks.answerQuestion,
}));

import { POST } from "./route";

function askRequest(body: string) {
  return new NextRequest("http://localhost/api/ask", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "9.9.9.9, 10.0.0.1" },
    body,
  });
}

describe("POST /api/ask", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkRate.mockResolvedValue({ ok: true });
  });

  it("answers with the structured result", async () => {
    mocks.answerQuestion.mockResolvedValueOnce({ answer: "답", grounded: true, slugs: ["snode"] });

    const response = await POST(askRequest(JSON.stringify({ question: " 스노드 성과는? " })));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ answer: "답", grounded: true, slugs: ["snode"] });
    expect(mocks.checkRate).toHaveBeenCalledWith({}, "9.9.9.9");
    expect(mocks.answerQuestion.mock.calls[0][0]).toMatchObject({ question: "스노드 성과는?", history: [] });
  });

  it.each([
    ["not json", 400],
    [JSON.stringify({ question: "" }), 400],
    [JSON.stringify({ question: "x".repeat(301) }), 400],
    [JSON.stringify({ question: "q", history: [{ question: 1 }] }), 400],
    [JSON.stringify({ question: "x".repeat(17 * 1024) }), 413],
  ])("rejects %#", async (body, status) => {
    const response = await POST(askRequest(body));

    expect(response.status).toBe(status);
    expect(mocks.answerQuestion).not.toHaveBeenCalled();
  });

  it("refuses when the visitor is over the limit", async () => {
    mocks.checkRate.mockResolvedValueOnce({ ok: false, scope: "visitor" });

    const response = await POST(askRequest(JSON.stringify({ question: "q" })));

    expect(response.status).toBe(429);
    expect(mocks.answerQuestion).not.toHaveBeenCalled();
  });

  it("fails closed when the counter store is unavailable", async () => {
    mocks.checkRate.mockRejectedValueOnce(new Error("no redis"));

    const response = await POST(askRequest(JSON.stringify({ question: "q" })));

    expect(response.status).toBe(503);
    expect(mocks.answerQuestion).not.toHaveBeenCalled();
  });

  it("returns 429 when the gateway limit wraps inside the retry error", async () => {
    const limit = Object.assign(new Error("limit"), { name: "GatewayRateLimitError" });
    mocks.answerQuestion.mockRejectedValueOnce(
      Object.assign(new Error("retry"), { name: "AI_RetryError", lastError: limit }),
    );

    const response = await POST(askRequest(JSON.stringify({ question: "q" })));

    expect(response.status).toBe(429);
  });

  it("returns 502 when the model call fails", async () => {
    mocks.answerQuestion.mockRejectedValueOnce(new Error("gateway"));

    const response = await POST(askRequest(JSON.stringify({ question: "q" })));

    expect(response.status).toBe(502);
  });
});
