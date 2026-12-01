import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";

const inputSchema = z.object({
  fileDataUrl: z.string().min(20).max(15_000_000),
  fileName: z.string().max(255).optional(),
  attempt: z.number().optional(),
});

export type AnalyzeReportResult = {
  summary: string;
  likelyCondition: string;
  likelyBodyArea: string;
  symptoms: string;
  severity: string;
  recommendedSpecialty: string;
  error?: string;
};

// ─── Env loader ───────────────────────────────────────────────────────────────
function getEnvVar(key: string): string | undefined {
  if (typeof process !== "undefined" && process.env[key]) return process.env[key];
  if (typeof process !== "undefined" && process.env[`VITE_${key}`])
    return process.env[`VITE_${key}`];
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const envFile = fs.readFileSync(envPath, "utf-8");
      // Match LAST occurrence so duplicate keys use the latest value
      const matches = [...envFile.matchAll(new RegExp(`^${key}\\s*=\\s*(.*)$`, "gm"))];
      if (matches.length > 0) {
        let val = matches[matches.length - 1][1].trim();
        if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
        else if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
        return val;
      }
    }
  } catch (_) {
    // ignore FS errors in edge environments
  }
  return undefined;
}

// ─── Supported MIME types for Gemini Vision ───────────────────────────────────
const SUPPORTED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

// ─── Sleep helper ─────────────────────────────────────────────────────────────
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ─── Call Gemini with retry ───────────────────────────────────────────────────
async function callGemini(
  apiKey: string,
  parts: object[],
  maxRetries = 3,
): Promise<{ ok: true; data: AnalyzeReportResult } | { ok: false; error: string }> {
  const models = ["gemini-2.0-flash", "gemini-1.5-flash-latest", "gemini-1.5-pro-latest"];
  let lastError = "Unknown error";

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const model = models[Math.min(attempt, models.length - 1)];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    try {
      console.log(`[Report] Attempt ${attempt + 1}/${maxRetries} using ${model}`);

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        console.error(`[Report] Gemini ${res.status}: ${text}`);

        if (res.status === 400) {
          // Bad request — no point retrying
          lastError =
            "The file could not be processed. Please ensure it is a valid medical report (JPG, PNG, WEBP, or PDF).";
          break;
        }

        // 429 / 503 → wait and retry
        lastError = "Service temporarily unavailable. Retrying…";
        if (attempt < maxRetries - 1) await sleep(1500 * (attempt + 1));
        continue;
      }

      const json = await res.json();
      const raw = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

      if (!raw) {
        console.warn("[Report] Empty response from Gemini");
        lastError = "No analysis was returned. Please try again.";
        if (attempt < maxRetries - 1) await sleep(1000);
        continue;
      }

      // Strip possible markdown fences before parsing
      const cleaned = raw
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();

      let parsed: Record<string, string>;
      try {
        parsed = JSON.parse(cleaned);
      } catch (_) {
        console.error(
          "[Report] JSON parse failed, falling back to raw OCR text extraction:",
          cleaned.slice(0, 200),
        );

        // OCR Fallback: scan raw text for body parts
        const lowerText = cleaned.toLowerCase();
        const bodyParts = [
          "heart",
          "kidney",
          "brain",
          "eye",
          "skin",
          "bone",
          "joint",
          "ear",
          "nose",
          "throat",
          "lung",
          "stomach",
          "digestive",
          "liver",
          "reproductive",
          "gynecology",
          "child",
          "cancer",
          "mental",
          "teeth",
          "tooth",
        ];

        let foundBodyArea = "";
        for (const bp of bodyParts) {
          if (lowerText.includes(bp)) {
            foundBodyArea = bp;
            break;
          }
        }

        parsed = {
          summary: cleaned.substring(0, 300) + (cleaned.length > 300 ? "..." : ""),
          likelyCondition: "Unclear Condition",
          likelyBodyArea: foundBodyArea,
          symptoms: "",
          severity: "Unknown",
          recommendedSpecialty: "",
        };

        // Return this salvaged data immediately instead of retrying
        return {
          ok: true,
          data: {
            summary: parsed.summary,
            likelyCondition: parsed.likelyCondition,
            likelyBodyArea: parsed.likelyBodyArea,
            symptoms: parsed.symptoms,
            severity: parsed.severity,
            recommendedSpecialty: parsed.recommendedSpecialty,
          },
        };
      }

      return {
        ok: true,
        data: {
          summary: parsed.summary ?? "",
          likelyCondition: parsed.likelyCondition ?? "",
          likelyBodyArea: parsed.likelyBodyArea ?? "",
          symptoms: parsed.symptoms ?? "",
          severity: parsed.severity ?? "",
          recommendedSpecialty: parsed.recommendedSpecialty ?? "",
        },
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[Report] Network error on attempt ${attempt + 1}:`, msg);
      lastError =
        "Sorry, I couldn't analyze the report right now. Please try again in a few moments.";
      if (attempt < maxRetries - 1) await sleep(1000 * (attempt + 1));
    }
  }

  return {
    ok: false,
    error: "Sorry, I couldn't analyze the report right now. Please try again in a few moments.",
  };
}

// ─── Server function ──────────────────────────────────────────────────────────
export const analyzeReport = createServerFn({ method: "POST" })
  .inputValidator(inputSchema)
  .handler(async ({ data }): Promise<AnalyzeReportResult> => {
    console.log("[Report] analyzeReport called, file:", data.fileName ?? "unknown");

    const apiKey = getEnvVar("GEMINI_API_KEY");
    if (!apiKey) {
      console.error("[Report] GEMINI_API_KEY not configured");
      return {
        summary: "",
        likelyCondition: "",
        likelyBodyArea: "",
        symptoms: "",
        severity: "",
        recommendedSpecialty: "",
        error: "Sorry, I couldn't analyze the report right now. Please try again in a few moments.",
      };
    }

    // ── Parse the data URL ──────────────────────────────────────────────────
    const mimeMatch = data.fileDataUrl.match(
      /^data:([a-zA-Z0-9-]+\/[a-zA-Z0-9-+.]+);base64,(.+)$/s,
    );

    if (!mimeMatch) {
      return {
        summary: "",
        likelyCondition: "",
        likelyBodyArea: "",
        symptoms: "",
        severity: "",
        recommendedSpecialty: "",
        error: "Sorry, I couldn't analyze the report right now. Please try again in a few moments.",
      };
    }

    const mimeType = mimeMatch[1].toLowerCase();
    const base64Data = mimeMatch[2];

    console.log("[Report] MIME type:", mimeType);
    console.log("[Report] Approx file size:", Math.round((base64Data.length * 3) / 4), "bytes");

    if (!SUPPORTED_MIME_TYPES.has(mimeType)) {
      return {
        summary: "",
        likelyCondition: "",
        likelyBodyArea: "",
        symptoms: "",
        severity: "",
        recommendedSpecialty: "",
        error: "Sorry, I couldn't analyze the report right now. Please try again in a few moments.",
      };
    }

    // ── Build Gemini parts array ────────────────────────────────────────────
    const prompt = `You are a medical report analysis AI. Carefully analyze the uploaded medical report (image or PDF) and extract the following information.

Return EXACTLY a JSON object with these fields and no other text:
{
  "summary": "2-3 sentence plain-English summary of the key findings",
  "likelyCondition": "The most likely disease or condition mentioned (single concise phrase)",
  "likelyBodyArea": "MUST be one of: Heart, Kidney, Brain, Eye, Skin, Bones/Joints, Ear/Nose/Throat, Lungs, Stomach/Digestive System, Liver, Female Reproductive System, Child Health, Cancer, Mental Health, Teeth, Other",
  "symptoms": "Comma-separated list of symptoms found in the report",
  "severity": "One of: Low, Medium, High",
  "recommendedSpecialty": "The medical specialist most appropriate (e.g. Cardiologist, Nephrologist, Neurologist, Ophthalmologist, Dermatologist, Orthopedic Surgeon, ENT Specialist, Pulmonologist, Gastroenterologist, Hepatologist, Gynecologist, Pediatrician, Oncologist, Psychiatrist, Dentist, General Physician)"
}

Rules:
- If the document is not a medical report, still return valid JSON with "summary" explaining what the document appears to be, and empty strings for the other fields.
- Never include any text outside the JSON object.
- Do not use markdown fences or backticks.`;

    const parts: object[] = [
      { text: prompt },
      {
        inlineData: {
          mimeType: mimeType,
          data: base64Data,
        },
      },
    ];

    // ── Call Gemini with retry ──────────────────────────────────────────────
    const result = await callGemini(apiKey, parts, 3);

    if (!result.ok) {
      return {
        summary: "",
        likelyCondition: "",
        likelyBodyArea: "",
        symptoms: "",
        severity: "",
        recommendedSpecialty: "",
        error: result.error,
      };
    }

    console.log("[Report] Analysis successful:", result.data.likelyCondition);
    return result.data;
  });
