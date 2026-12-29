import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

export const DEFAULT_OPENAI_MODEL = "gpt-6.3-astra";

export const OPENAI_SETUP_ERROR =
  "OPENAI_API_KEY is not set. Add it to gymtracker/.env.local to use AI Coach.";

export function hasOpenAIApiKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export function getOpenAIModelId(): string {
  return process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
}

export function getCoachStatus() {
  return {
    configured: hasOpenAIApiKey(),
    model: getOpenAIModelId(),
  };
}
