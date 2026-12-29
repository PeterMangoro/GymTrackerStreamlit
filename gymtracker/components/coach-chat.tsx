"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  getToolName,
  isToolUIPart,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Surface } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const TOOL_LABELS: Record<string, string> = {
  getRecentWorkouts: "Recent workouts",
  getWorkoutById: "Workout lookup",
  getAnalyticsSnapshot: "Analytics snapshot",
  getSavedPlans: "Saved plans",
  getRecommendationHistory: "Recommendation history",
  recommendExercises: "Exercise recommendations",
  recommendCompleteWorkout: "Complete workout",
  addWorkout: "Log workout",
  updateWorkout: "Update workout",
  addQuickNote: "Quick Note",
  saveWorkoutPlan: "Save plan",
  saveRecommendationHistory: "Save recommendations",
  deleteWorkout: "Delete workout",
  deleteWorkoutPlan: "Delete plan",
  deleteRecommendationHistory: "Delete history",
};

const WRITE_TOOLS = new Set([
  "addWorkout",
  "updateWorkout",
  "addQuickNote",
  "saveWorkoutPlan",
  "saveRecommendationHistory",
  "deleteWorkout",
  "deleteWorkoutPlan",
  "deleteRecommendationHistory",
]);

export function CoachChat({ openaiConfigured }: { openaiConfigured: boolean }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat" }),
    [],
  );
  const { messages, sendMessage, status, error, addToolApprovalResponse } =
    useChat({
      transport,
      sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    });

  const busy = status === "streaming" || status === "submitted";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, status]);

  useEffect(() => {
    if (status !== "ready") {
      return;
    }

    const wroteData = messages.some((message) =>
      message.parts.some(
        (part) =>
          isToolUIPart(part) &&
          WRITE_TOOLS.has(getToolName(part)) &&
          part.state === "output-available",
      ),
    );

    if (wroteData) {
      router.refresh();
    }
  }, [messages, router, status]);

  if (!openaiConfigured) {
    return (
      <Surface className="mt-4">
        <h2 className="mb-2 font-semibold">Coach chat</h2>
        <p className="text-sm text-muted-foreground">
          Chat is unavailable until OPENAI_API_KEY is set in gymtracker/.env.local.
        </p>
      </Surface>
    );
  }

  return (
    <Surface className="mt-4 space-y-4">
      <div>
        <h2 className="font-semibold">Coach chat</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ask about recovery, generate a session, or log a workout. Deletes wait
          for your confirmation.
        </p>
      </div>

      <div className="max-h-[min(28rem,calc(100dvh-18rem))] space-y-3 overflow-y-auto rounded-2xl border border-border bg-muted/30 p-3">
        {messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Try “How recovered am I?”, “Recommend a pull session”, or “Log bench
            3x8x80kg today”.
          </p>
        ) : null}

        {messages.map((message) => (
          <div key={message.id} className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {message.role === "user" ? "You" : "Coach"}
            </p>
            {message.parts.map((part, index) => {
              if (part.type === "text") {
                return (
                  <p
                    key={`${message.id}-${index}`}
                    className="whitespace-pre-wrap text-sm"
                  >
                    {part.text}
                  </p>
                );
              }

              if (!isToolUIPart(part)) {
                return null;
              }

              const toolName = getToolName(part);
              const label = TOOL_LABELS[toolName] ?? toolName;

              if (
                part.state === "approval-requested" &&
                !part.approval.isAutomatic
              ) {
                return (
                  <div
                    key={part.toolCallId}
                    className="rounded-2xl border border-border bg-card px-3 py-2 text-sm"
                  >
                    <p>
                      Confirm {label.toLowerCase()}
                      {"input" in part && part.input
                        ? `: ${JSON.stringify(part.input)}`
                        : "?"}
                    </p>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <Button
                        type="button"
                        className="w-full sm:w-auto"
                        onClick={() =>
                          addToolApprovalResponse({
                            id: part.approval.id,
                            approved: true,
                          })
                        }
                      >
                        Confirm
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full sm:w-auto"
                        onClick={() =>
                          addToolApprovalResponse({
                            id: part.approval.id,
                            approved: false,
                          })
                        }
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                );
              }

              return (
                <p
                  key={part.toolCallId}
                  className="text-xs text-muted-foreground"
                >
                  {label}: {part.state.replaceAll("-", " ")}
                </p>
              );
            })}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {error ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : null}

      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          const text = input.trim();
          if (!text || busy) {
            return;
          }
          void sendMessage({ text });
          setInput("");
        }}
      >
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask the coach or log a workout..."
          disabled={busy}
        />
        <Button
          type="submit"
          className="w-full sm:w-auto"
          disabled={busy || input.trim().length === 0}
        >
          {busy ? "Working..." : "Send"}
        </Button>
      </form>
    </Surface>
  );
}
