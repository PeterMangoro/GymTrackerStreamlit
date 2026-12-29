"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  getToolName,
  isToolUIPart,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";
import { MessageCircle, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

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

export function CoachChatFab({
  openaiConfigured,
}: {
  openaiConfigured: boolean;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <div
        className={cn(
          "fixed inset-x-3 z-40 h-[min(36rem,calc(100dvh-11.5rem-env(safe-area-inset-bottom)))] flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-xl sm:inset-x-auto sm:right-4 sm:w-[24rem]",
          "bottom-[calc(9.25rem+env(safe-area-inset-bottom))]",
          open ? "flex" : "hidden",
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Coach chat"
        aria-hidden={!open}
      >
        <CoachChat
          openaiConfigured={openaiConfigured}
          open={open}
          onClose={() => setOpen(false)}
        />
      </div>

      <Button
        type="button"
        size="icon"
        className="fixed right-4 z-40 size-14 rounded-full shadow-lg bottom-[calc(5.75rem+env(safe-area-inset-bottom))]"
        aria-label={open ? "Close coach chat" : "Open coach chat"}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </Button>
    </>
  );
}

export function CoachChat({
  openaiConfigured,
  open,
  onClose,
}: {
  openaiConfigured: boolean;
  open: boolean;
  onClose: () => void;
}) {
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
    if (!open) {
      return;
    }

    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open, status]);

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

  return (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="font-semibold">Coach chat</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ask about recovery, generate a session, or log a workout. Deletes
            wait for your confirmation.
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close coach chat"
          onClick={onClose}
        >
          <X />
        </Button>
      </div>

      {!openaiConfigured ? (
        <p className="px-4 py-4 text-sm text-muted-foreground">
          Chat is unavailable until OPENAI_API_KEY is set in gymtracker/.env.local.
        </p>
      ) : (
        <>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {messages.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Try “How recovered am I?”, “Recommend a pull session”, or “Log
                bench 3x8x80kg today”.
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
                        className="rounded-2xl border border-border bg-muted/40 px-3 py-2 text-sm"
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
            <p className="px-4 text-sm text-destructive">{error.message}</p>
          ) : null}

          <form
            className="space-y-2 border-t border-border px-4 py-3"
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
        </>
      )}
    </>
  );
}
