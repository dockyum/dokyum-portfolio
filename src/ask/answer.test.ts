import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";

import { answerQuestion, buildPrompt, buildSystemPrompt } from "./answer";
import { buildAskContext } from "./context";

function mockModel(json: unknown) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify(json) }],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
        outputTokens: { total: 20, text: 20, reasoning: undefined },
      },
      warnings: [],
    }),
  });
}

describe("buildAskContext", () => {
  const context = buildAskContext();

  it("carries every project with its slug, period and facts", () => {
    for (const slug of ["snode", "coffeeting", "matching-admin", "moum", "butlerlee", "touchpoint"]) {
      expect(context).toContain(`(slug: ${slug})`);
    }
    expect(context).toContain("35분에서 4.15분");
    expect(context).toContain("커피팅주식회사");
  });

  it("leaves out media paths", () => {
    expect(context).not.toMatch(/assets\/projects\//);
  });
});

describe("prompts", () => {
  it("wraps the portfolio and forbids invented numbers", () => {
    const system = buildSystemPrompt("CONTEXT");

    expect(system).toContain("<portfolio>\nCONTEXT\n</portfolio>");
    expect(system).toContain("숫자");
  });

  it("keeps only the last four turns", () => {
    const history = Array.from({ length: 6 }, (_, i) => ({ question: `q${i}`, answer: `a${i}` }));
    const prompt = buildPrompt("지금 질문", history);

    expect(prompt).not.toContain("q1");
    expect(prompt).toContain("q2");
    expect(prompt.endsWith("질문: 지금 질문")).toBe(true);
  });
});

describe("answerQuestion", () => {
  it("returns the structured answer and drops unknown or repeated slugs", async () => {
    const result = await answerQuestion({
      question: "매칭 어드민 성과는?",
      model: mockModel({
        answer: " 매칭 처리 시간을 35분에서 4.15분으로 줄였어요. ",
        grounded: true,
        slugs: ["matching-admin", "matching-admin", "nope", "coffeeting", "moum", "snode"],
      }),
    });

    expect(result).toEqual({
      answer: "매칭 처리 시간을 35분에서 4.15분으로 줄였어요.",
      grounded: true,
      slugs: ["matching-admin", "coffeeting", "moum"],
    });
  });
});
