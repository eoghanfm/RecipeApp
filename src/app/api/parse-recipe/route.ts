import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { NextResponse } from "next/server";
import type { RecipeDraft } from "@/lib/recipes";
import type { RecipeIngredient, RecipeStep } from "@/types/database";

const MODEL_NAME = "gemini-3.5-flash-lite";
const MAX_INPUT_CHARS = 25_000;

const RECIPE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: "Clean, concise recipe title.",
    },
    description: {
      type: Type.STRING,
      description:
        "Brief 1-sentence summary of the dish. Empty string if not clear.",
    },
    ingredients: {
      type: Type.ARRAY,
      description: "Structured list of ingredients.",
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: "Ingredient name (e.g. 'garlic', 'olive oil').",
          },
          amount: {
            type: Type.STRING,
            description:
              "Quantity as text (e.g. '2', '1/2', 'to taste'). Empty string if unspecified.",
          },
          unit: {
            type: Type.STRING,
            description:
              "Unit of measurement (e.g. 'tbsp', 'g', 'cloves', 'cup'). Empty string if unitless.",
          },
        },
        required: ["name", "amount", "unit"],
      },
    },
    steps: {
      type: Type.ARRAY,
      description: "Ordered cooking steps.",
      items: {
        type: Type.OBJECT,
        properties: {
          order: {
            type: Type.INTEGER,
            description: "1-based step index.",
          },
          instruction: {
            type: Type.STRING,
            description: "Clear, actionable single step instruction.",
          },
          timer_seconds: {
            type: Type.INTEGER,
            nullable: true,
            description:
              "Duration in total integer seconds whenever a cooking, baking, boiling, simmering, resting, or marinating time is mentioned in this step (e.g. 10 minutes = 600, 90 seconds = 90, 1 hour = 3600). Null if no duration is mentioned.",
          },
        },
        required: ["order", "instruction"],
      },
    },
  },
  required: ["title", "description", "ingredients", "steps"],
};

const SYSTEM_PROMPT = `You extract clean, structured recipes from messy notes, TikTok captions, video transcripts, or raw recipe text.
Rules:
- Infer a clear, concise title if one is missing.
- Keep description short (one sentence max) or empty string.
- Split ingredients cleanly into amount, unit, and name. Do not repeat the amount or unit inside the name.
- Rewrite steps into clear, concise, sequential cooking instructions.
- Whenever a step mentions a time duration (e.g., "simmer 15 mins", "bake 25-30 minutes", "sear 2 min per side", "rest 5 minutes"), convert it to integer timer_seconds (for a range like 25-30 min, use the lower bound or midpoint like 1500). If a step has no timer, set timer_seconds to null.
- Do not invent ingredients or steps that aren't implied by the text.`;

interface RawParsedRecipe {
  title?: unknown;
  description?: unknown;
  ingredients?: unknown;
  steps?: unknown;
}

function normalizeParsedRecipe(raw: RawParsedRecipe): RecipeDraft {
  const title =
    typeof raw.title === "string" && raw.title.trim()
      ? raw.title.trim()
      : "Untitled Recipe";

  const description =
    typeof raw.description === "string" ? raw.description.trim() : "";

  const ingredients: RecipeIngredient[] = Array.isArray(raw.ingredients)
    ? raw.ingredients
        .filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null,
        )
        .map((item) => ({
          name: typeof item.name === "string" ? item.name.trim() : "",
          amount: typeof item.amount === "string" ? item.amount.trim() : "",
          unit: typeof item.unit === "string" ? item.unit.trim() : "",
        }))
        .filter((item) => item.name.length > 0)
    : [];

  const steps: RecipeStep[] = Array.isArray(raw.steps)
    ? raw.steps
        .filter(
          (item): item is Record<string, unknown> =>
            typeof item === "object" && item !== null,
        )
        .map((item, idx) => {
          const rawTimer =
            typeof item.timer_seconds === "number" &&
            Number.isFinite(item.timer_seconds) &&
            item.timer_seconds > 0
              ? Math.round(item.timer_seconds)
              : undefined;

          return {
            order: idx + 1,
            instruction:
              typeof item.instruction === "string"
                ? item.instruction.trim()
                : "",
            ...(rawTimer ? { timer_seconds: rawTimer } : {}),
          };
        })
        .filter((step) => step.instruction.length > 0)
        .map((step, idx) => ({ ...step, order: idx + 1 }))
    : [];

  return { title, description, ingredients, steps };
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured. Add it to .env.local and restart the dev server.",
      },
      { status: 500 },
    );
  }

  let body: { rawText?: unknown };
  try {
    body = (await request.json()) as { rawText?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const rawText = typeof body.rawText === "string" ? body.rawText.trim() : "";
  if (!rawText) {
    return NextResponse.json(
      { error: "Paste some recipe notes or text to extract." },
      { status: 400 },
    );
  }

  if (rawText.length > MAX_INPUT_CHARS) {
    return NextResponse.json(
      {
        error: `Text is too long (${rawText.length.toLocaleString()} chars). Please keep it under ${MAX_INPUT_CHARS.toLocaleString()} characters.`,
      },
      { status: 400 },
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: rawText,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: RECIPE_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return NextResponse.json(
        { error: "Gemini returned an empty response. Try pasting more detail." },
        { status: 502 },
      );
    }

    const parsed = JSON.parse(text) as RawParsedRecipe;
    const recipe = normalizeParsedRecipe(parsed);

    return NextResponse.json({ recipe });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to parse recipe with Gemini.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
