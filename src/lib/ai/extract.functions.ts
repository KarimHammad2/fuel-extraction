import { createServerFn } from "@tanstack/react-start";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText, Output } from "ai";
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

const RawExtractionSchema = z.record(z.unknown());

function normalizeKey(key: string) {
  return key.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function pick(raw: Record<string, unknown>, aliases: string[]) {
  const entries = Object.entries(raw);
  for (const alias of aliases) {
    const normalizedAlias = normalizeKey(alias);
    const found = entries.find(([key]) => normalizeKey(key) === normalizedAlias);
    if (found) return found[1];
  }
  return undefined;
}

function toStringOrNull(value: unknown) {
  if (value == null) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function toNumberOrNull(value: unknown) {
  if (value == null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const parsed = Number(value.replace(",", ".").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toDateOrNull(value: unknown) {
  const text = toStringOrNull(value);
  if (!text) return null;

  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return text;

  const dmy = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  return null;
}

function toTimeOrNull(value: unknown) {
  const text = toStringOrNull(value);
  if (!text) return null;

  const hhmmss = text.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (hhmmss) return `${hhmmss[1]}:${hhmmss[2]}${hhmmss[3] ? `:${hhmmss[3]}` : ""}`;

  return null;
}

function inferCurrency(raw: Record<string, unknown>) {
  for (const [key, value] of Object.entries(raw)) {
    const haystack = `${key} ${typeof value === "string" ? value : ""}`.toLowerCase();
    if (haystack.includes("ron") || haystack.includes("lei")) return "RON";
    if (haystack.includes("eur") || haystack.includes("euro")) return "EUR";
    if (haystack.includes("usd") || haystack.includes("dollar")) return "USD";
    if (haystack.includes("gbp") || haystack.includes("pound")) return "GBP";
  }
  return null;
}

function normalizeExtraction(raw: Record<string, unknown>) {
  const station_name = toStringOrNull(pick(raw, ["station_name", "station", "station name"]));
  const receipt_number = toStringOrNull(pick(raw, ["receipt_number", "receipt no", "receipt number", "receipt #", "no"]));
  const receipt_date = toDateOrNull(pick(raw, ["receipt_date", "date"]));
  const receipt_time = toTimeOrNull(pick(raw, ["receipt_time", "time"]));
  const fuel_type = toStringOrNull(pick(raw, ["fuel_type", "fuel type"]));
  const fuel_grade = toStringOrNull(pick(raw, ["fuel_grade", "fuel grade", "grade"]));
  const quantity = toNumberOrNull(pick(raw, ["quantity", "quantity liters", "liters", "quantity l"]));
  const unit_price = toNumberOrNull(pick(raw, ["unit_price", "unit price", "unit price ron/l", "unit price/l", "price"]));
  const total_amount = toNumberOrNull(pick(raw, ["total_amount", "total", "total amount", "total amount ron"]));
  const vat_amount = toNumberOrNull(pick(raw, ["vat_amount", "vat", "vat ron"]));
  const vat_percentage = toNumberOrNull(pick(raw, ["vat_percentage", "vat percent", "vat %", "tax"]));
  const currency = toStringOrNull(pick(raw, ["currency"])) ?? inferCurrency(raw);
  const payment_method = toStringOrNull(pick(raw, ["payment_method", "payment method"]));
  const address = toStringOrNull(pick(raw, ["address"]));
  const merchant_phone = toStringOrNull(pick(raw, ["merchant_phone", "phone"]));
  const vehicle_registration = toStringOrNull(pick(raw, ["vehicle_registration", "vehicle"]));
  const providedConfidence = toNumberOrNull(pick(raw, ["confidence_score", "confidence", "score"]));
  const populatedFields = [
    station_name,
    receipt_number,
    receipt_date,
    receipt_time,
    fuel_type,
    fuel_grade,
    quantity,
    unit_price,
    total_amount,
    vat_amount,
    vat_percentage,
    currency,
    payment_method,
    address,
    merchant_phone,
    vehicle_registration,
  ].filter((value) => value != null).length;
  const confidence_score = providedConfidence ?? Math.min(1, Math.max(0.1, populatedFields / 16));

  return ExtractionSchema.parse({
    station_name,
    receipt_number,
    receipt_date,
    receipt_time,
    fuel_type,
    fuel_grade,
    quantity,
    unit_price,
    total_amount,
    vat_amount,
    vat_percentage,
    currency,
    payment_method,
    address,
    merchant_phone,
    vehicle_registration,
    confidence_score,
  });
}

export const extractReceipt = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => InputSchema.parse(d))
  .handler(async ({ data }) => {
    try {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) return { ok: false as const, error: "config", message: "OPENAI_API_KEY missing" };

      const provider = createOpenAICompatible({
        name: "openai",
        baseURL: "https://api.openai.com/v1",
        apiKey,
      });

      const result = await generateText({
        model: provider(process.env.OPENAI_MODEL ?? "gpt-4.1-mini"),
        output: Output.object({ schema: RawExtractionSchema }),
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
      return { ok: true as const, data: normalizeExtraction(result.output) };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Surface 429 / 402 distinctly so the UI can show a useful message.
      if (msg.includes("429")) return { ok: false as const, error: "rate_limit", message: "AI is rate-limited. Try again shortly." };
      if (msg.includes("402")) return { ok: false as const, error: "credits", message: "AI credits exhausted. Add credits in workspace settings." };
      console.error("[extractReceipt]", err);
      return { ok: false as const, error: "extract_failed", message: msg };
    }
  });
