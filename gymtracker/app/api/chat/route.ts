import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { openai } from "@ai-sdk/openai";

import {
  OPENAI_SETUP_ERROR,
  getOpenAIModelId,
  hasOpenAIApiKey,
} from "@/lib/ai/config";
import { coachToolApproval, coachTools } from "@/lib/ai/chat-tools";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!hasOpenAIApiKey()) {
    return Response.json({ error: OPENAI_SETUP_ERROR }, { status: 503 });
  }

  const { messages }: { messages: UIMessage[] } = await req.json();

  const result = streamText({
    model: openai(getOpenAIModelId()),
    instructions: `You are gymnote+ AI Coach. Help the athlete log training, inspect analytics, and plan sessions.
Use tools for every data read or write. Never invent workout ids, PRs, or history.
When logging, use sets x reps x weight notation such as 3x10x80kg, 3xfailure, 3x10/side, BW, or Rest Day 0.
Deletes require user confirmation. Ask before calling a delete tool if the request is ambiguous.
After a successful write, tell the user what changed.`,
    messages: await convertToModelMessages(messages, { tools: coachTools }),
    tools: coachTools,
    toolApproval: coachToolApproval,
    stopWhen: isStepCount(8),
    experimental_toolApprovalSecret: process.env.OPENAI_API_KEY,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
