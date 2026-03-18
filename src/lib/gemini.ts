import { z } from "zod";
import { logger } from "@/lib/logger";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

// Schema for the expected output from Gemini
const TaskSchema = z.object({
  title: z.string().describe("Short title of the task"),
  prompt: z.string().describe("Detailed instructions for the AI agent to execute this task"),
  priority: z.enum(["high", "medium", "low"]).describe("Priority of the task"),
  estimatedComplexity: z.enum(["simple", "moderate", "complex"]).optional(),
});

export type GeneratedTask = z.infer<typeof TaskSchema>;

const ResponseSchema = z.object({
  tasks: z.array(TaskSchema),
  thoughtProcess: z.string().optional().describe("Brief explanation of why these tasks were chosen"),
});

export class GeminiClient {
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model = "gemini-1.5-flash") {
    this.apiKey = apiKey;
    this.model = model;
  }

  async generateTasks(
    goal: string,
    completedTasks: string[] = [],
    failedTasks: string[] = [],
    repoSummary?: string,
    taskCount: number = 5
  ): Promise<GeneratedTask[]> {
    const systemPrompt = `
      You are an expert Technical Project Manager and Software Architect.
      Your goal is to autonomously manage a software project by generating actionable tasks for an AI coding agent (Jules).

      High-Level Goal: "${goal}"

      Repository Context (USE THIS DEEP ANALYSIS):
      ${repoSummary ? repoSummary : "No repository analysis available."}

      Task History:
      - Recently Completed: ${completedTasks.length ? completedTasks.join(", ") : "None"}
      - Recently Failed: ${failedTasks.length ? failedTasks.join(", ") : "None"}

      Instructions:
      1. Analyze the goal, repository context, and progress.
      2. Generate exactly ${taskCount} next logical steps (tasks).
      3. Each task must have a detailed 'prompt' that gives the AI agent specific context (e.g., "Create file X", "Refactor function Y", "Write tests for Z").
      4. Avoid vague tasks like "Think about X". Be concrete: "Implement X".
      5. If a previous task failed, propose a fix or a debugging step.

      Output JSON format:
      {
        "tasks": [
          { "title": "...", "prompt": "...", "priority": "high|medium|low" }
        ],
        "thoughtProcess": "..."
      }
    `;

    try {
      const response = await fetch(
        `${GEMINI_API_BASE}/${this.model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: systemPrompt }],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Gemini API Error: ${response.status} - ${error}`);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) {
        throw new Error("No content generated from Gemini");
      }

      const parsed = JSON.parse(text);
      const validated = ResponseSchema.parse(parsed);

      return validated.tasks;
    } catch (error) {
      logger.error({ err: error }, "Failed to generate tasks:");
      throw error;
    }
  }

  async listModels(): Promise<{ name: string; displayName: string }[]> {
    try {
      const response = await fetch(`${GEMINI_API_BASE}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
      });

      if (!response.ok) {
        // If key is invalid or empty, we might get an error.
        // We should just return empty list to avoid breaking UI.
        logger.warn(`Gemini API Error when listing models: ${response.status}`);
        return [];
      }

      const data = await response.json();
      // Filter for gemini models that support generateContent
      const models = (data.models || []) as {
        name: string;
        displayName: string;
        supportedGenerationMethods?: string[];
      }[];
      return models
        .filter(
          (m) =>
            m.name.includes("gemini") &&
            m.supportedGenerationMethods?.includes("generateContent")
        )
        .map((m) => ({
          name: m.name.split("/").pop() || m.name, // "models/gemini-1.5-flash" -> "gemini-1.5-flash"
          displayName: m.displayName,
        }));
    } catch (error) {
      logger.error({ err: error }, "Failed to list models:");
      return [];
    }
  }
}
