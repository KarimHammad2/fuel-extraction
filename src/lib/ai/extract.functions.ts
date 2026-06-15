import { openai } from "@ai-sdk/openai";
import { createServerFn } from "@tanstack/react-start";
import { generateObject } from "ai";
import { z } from "zod";

const ExtractionSchema = z.object({
  station_name: z.string().nullable(),
  receipt_number: z.string().nullable(),
  receipt_date: z.string().nullable().describe("ISO date YYYY-MM-DD"),
  receipt_time: z.string().nullable().describe("HH:MM or HH:MM:SS"),
  fuel_type: z.string().nullable().describe("e.g. Diesel, Petrol, Unleaded"),
  fuel_grade: z.string().nullable().describe("e.g. 95, 98, Premium"),
  quantity: z.number().nullable().describe("Liters or gallons purchased"),
  unit_price: z.number().nullable(),
  total_amount: z.number().nullable(),
  vat_amount: z.number().nullable(),
  vat_percentage: z.number().nullable(),
  currency: z.string().nullable().describe("ISO 4217 code if known, else symbol"),
  payment_method: z.string().nullable(),
  address: z.string().nullable(),
  merchant_phone: z.string().nullable(),
  vehicle_registration: z.string().nullable(),
  confidence_score: z.number().min(0).max(1).describe("Your overall extraction confidence 0-1"),
});

const InputSchema = z.object({
  image_data_url: z.string().min(20),
});

export const extractReceipt = createServerFn({ method: "POST" })
  .validator(InputSchema)
  .handler(async ({ data }) => {
    try {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) return { ok: false as const, error: "config", message: "OPENAI_API_KEY missing" };

      const result = await generateObject({
        model: openai(process.env.OPENAI_MODEL ?? "gpt-4.1-mini", { apiKey }),
        schema: ExtractionSchema,
        messages: [
          {
            role: "system",
            content:
              "You extract structured data from fuel-station receipts. Return ONLY valid JSON and only values clearly visible on the receipt. If a value is missing, unclear, or you are not confident, set it to null. Never invent values. Numbers must be numeric (no currency symbols).",
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Extract the fuel receipt fields from this image as JSON." },
              { type: "image", image: data.image_data_url },
            ],
          },
        ],
      });
      return { ok: true as const, data: result.object };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Surface 429 / 402 distinctly so the UI can show a useful message.
      if (msg.includes("429")) return { ok: false as const, error: "rate_limit", message: "AI is rate-limited. Try again shortly." };
      if (msg.includes("402")) return { ok: false as const, error: "credits", message: "AI credits exhausted. Add credits in workspace settings." };
      console.error("[extractReceipt]", err);
      return { ok: false as const, error: "extract_failed", message: msg };
    }
  });
