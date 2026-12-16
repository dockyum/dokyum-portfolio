import { NextRequest, NextResponse } from "next/server";

import { answerQuestion, MAX_HISTORY_TURNS, MAX_QUESTION_CHARS, type AskTurn } from "@/ask/answer";
import { checkRate, createRedisCounterStore } from "@/ask/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_BODY_BYTES = 16 * 1024;

type AskBody = { question: string; history: AskTurn[] };

function parseBody(text: string): AskBody | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) return null;

  const { question, history = [] } = parsed as { question?: unknown; history?: unknown };

  if (typeof question !== "string" || !Array.isArray(history)) return null;

  const turns = history.slice(-MAX_HISTORY_TURNS);
  const valid = turns.every(
    (turn): turn is AskTurn =>
      typeof turn === "object" &&
      turn !== null &&
      typeof (turn as AskTurn).question === "string" &&
      typeof (turn as AskTurn).answer === "string",
  );

  return valid ? { question: question.trim(), history: turns } : null;
}

/** The gateway's per-minute model limit, possibly wrapped in the SDK's retry error. */
function isRateLimited(error: unknown): boolean {
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const { name, lastError, cause } = current as { name?: string; lastError?: unknown; cause?: unknown };

    if (typeof name === "string" && name.includes("RateLimit")) return true;
    current = lastError ?? cause;
  }

  return false;
}

function visitorKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: NextRequest) {
  const text = await request.text();

  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "요청이 너무 커요." }, { status: 413 });
  }

  const body = parseBody(text);

  if (!body || body.question.length === 0) {
    return NextResponse.json({ error: "질문을 입력해 주세요." }, { status: 400 });
  }

  if (body.question.length > MAX_QUESTION_CHARS) {
    return NextResponse.json(
      { error: `질문은 ${MAX_QUESTION_CHARS}자까지 받아요.` },
      { status: 400 },
    );
  }

  try {
    const rate = await checkRate(createRedisCounterStore(), visitorKey(request));

    if (!rate.ok) {
      return NextResponse.json(
        { error: "질문이 너무 많아요. 잠시 후 다시 물어봐 주세요." },
        { status: 429 },
      );
    }
  } catch {
    return NextResponse.json({ error: "지금은 답할 수 없어요." }, { status: 503 });
  }

  try {
    const result = await answerQuestion({ ...body, abortSignal: request.signal });

    return NextResponse.json(result);
  } catch (error) {
    if (request.signal.aborted) {
      return new NextResponse(null, { status: 499 });
    }

    if (isRateLimited(error)) {
      return NextResponse.json(
        { error: "질문이 몰렸어요. 1분 뒤에 다시 물어봐 주세요." },
        { status: 429 },
      );
    }

    return NextResponse.json({ error: "지금은 답할 수 없어요." }, { status: 502 });
  }
}
