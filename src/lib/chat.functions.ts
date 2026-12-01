import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";

const inputSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.string(),
        content: z.string(),
      }),
    )
    .max(50),
  context: z
    .object({
      route: z.string().optional().nullable(),
      pageName: z.string().optional().nullable(),
      role: z.string().optional().nullable(),
      disease: z.string().optional().nullable(),
      aiDisease: z.string().optional().nullable(),
      bodyPart: z.string().optional().nullable(),
      symptoms: z.string().optional().nullable(),
      hospitalName: z.string().optional().nullable(),
    })
    .optional()
    .nullable(),
});

// ─── Env loader for multi-key support ──────────────────────────────────────────
function getApiKeys(): string[] {
  const keys: string[] = [];

  if (typeof process !== "undefined" && process.env.GEMINI_API_KEY) {
    keys.push(process.env.GEMINI_API_KEY);
  }

  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const envFile = fs.readFileSync(envPath, "utf-8");
      const matches = [...envFile.matchAll(/^GEMINI_API_KEY\s*=\s*(.*)$/gm)];
      for (const match of matches) {
        let val = match[1].trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (val && !keys.includes(val)) {
          keys.push(val);
        }
      }
    }
  } catch (_) {
    // ignore
  }

  return keys;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function readJson<T>(filename: string, defaultVal: T): T {
  try {
    const filePath = path.resolve(filename);
    if (!fs.existsSync(filePath)) return defaultVal;
    const content = fs.readFileSync(filePath, "utf-8");
    return JSON.parse(content) as T;
  } catch {
    return defaultVal;
  }
}

export const chatWithAI = createServerFn({ method: "POST" })
  .inputValidator(inputSchema)
  .handler(async ({ data }): Promise<{ response: string; errorLog?: string }> => {
    // Check Admin AI Settings
    const aiSettings = readJson<{ enabled: boolean; systemPrompt: string }>("ai-settings.json", {
      enabled: true,
      systemPrompt: "",
    });

    if (!aiSettings.enabled) {
      return {
        response:
          "The AI Assistant has been disabled by the system administrator. You can re-enable it anytime from the Admin Dashboard.",
      };
    }

    const apiKeys = getApiKeys();
    if (apiKeys.length === 0) {
      console.error("[Chat] No GEMINI_API_KEY configured");
      return {
        response: "The AI chat service is currently not configured. Please add an API key.",
      };
    }

    // ── Build system instruction ─────────────────────────────────────────────
    let systemInstruction = `You are MediFind AI Assistant — an intelligent, empathetic, and highly capable healthcare & navigation assistant for the MediFind platform.

## CORE RESPONSIBILITIES
1. **Health & Medical Guidance**: Answer general health, symptom, disease, and first-aid questions.
   - Always state that advice is for informational purposes and not a substitute for professional medical diagnosis.
   - Explain possible causes clearly without diagnosing with 100% certainty.
   - Provide safe, practical self-care steps.
   - Highlight red-flag warning signs that require urgent emergency care.
   - Suggest appropriate medical specialists (e.g. Cardiologist, Neurologist, General Physician).

2. **Hospital Recommendations**:
   - Guide users on finding specialist hospitals on MediFind based on symptoms, disease, or medical department needed.
   - Direct users to use the "Find Hospitals" tab to filter hospitals by area, specialty, and emergency availability.

3. **Blood Bank & Donation Guidance**:
   - **Blood Compatibility**:
     - O- is the universal red blood cell donor (donates to all; receives only O-).
     - AB+ is the universal recipient (receives from all; donates only to AB+).
     - A+ donates to A+, AB+; receives from A+, A-, O+, O-.
     - A- donates to A+, A-, AB+, AB-; receives from A-, O-.
     - B+ donates to B+, AB+; receives from B+, B-, O+, O-.
     - B- donates to B+, B-, AB+, AB-; receives from B-, O-.
     - AB- donates to AB+, AB-; receives from A-, B-, AB-, O-.
     - O+ donates to A+, B+, AB+, O+; receives from O+, O-.
   - **Eligibility Criteria**: Age 18–65, weight >= 45kg (or 50kg), hemoglobin >= 12.5 g/dL, pulse/BP normal, 56-day interval between whole blood donations. No active infection or recent tattoos/piercings within 6 months.
   - **Donation Process**: Registration -> Health Interview & Mini-Physical -> Quick Donation (8-10 mins) -> Rest & Refreshment (15 mins).
   - **Blood Safety**: Single-use sterile equipment only. No risk of contracting infections through donation. Red cells regenerate within weeks.
   - **MediFind Blood Bank Features**:
     - Donor Registration: Register profile with blood group, city, preferred hospital.
     - Hospital Blood Requests: Verified hospitals submit requests (Normal, Urgent, Emergency, Critical).
     - Hospital Coordination & Automated Email/SMS Notifications.
     - Emergency Escalation & Donor Search for urgent needs.

4. **App Navigation & Dashboard Guidance**:
   - Explain how to navigate MediFind (Home, Find Hospitals, Hospital Details, Blood Bank, Donor Dashboard, Hospital Dashboard, Admin Dashboard).
   - Help users register as donors, log in, or manage requests.

## TONE & CONVERSATION RULES
- Warm, polite, conversational, and direct.
- Never output raw JSON, stack traces, undefined, or null.
- Remember previous conversation messages. Understand pronouns like "it", "the pain", "that".
- Format responses cleanly with short paragraphs and bullet points where helpful.`;

    // Inject contextual info based on user's current location or active dashboard
    if (data.context) {
      const { route, pageName, role, disease, aiDisease, bodyPart, symptoms, hospitalName } =
        data.context;
      const contextLines: string[] = [];

      if (pageName || route)
        contextLines.push(`- Current Page: ${pageName || route} (Route: ${route || "N/A"})`);
      if (role) contextLines.push(`- User Role: ${role}`);
      if (hospitalName) contextLines.push(`- Selected Hospital: ${hospitalName}`);
      if (disease) contextLines.push(`- Selected Condition: ${disease}`);
      if (aiDisease && aiDisease !== disease)
        contextLines.push(`- AI-Detected Condition: ${aiDisease}`);
      if (bodyPart) contextLines.push(`- Body Part: ${bodyPart}`);
      if (symptoms) contextLines.push(`- Symptoms: ${symptoms}`);

      if (contextLines.length > 0) {
        systemInstruction +=
          `\n\n## CURRENT USER CONTEXT & LOCATION\n` +
          `Prioritize responses relevant to where the user currently is on MediFind:\n` +
          contextLines.join("\n");
      }
    }

    if (aiSettings.systemPrompt) {
      systemInstruction += `\n\n## ADMIN CUSTOM SYSTEM INSTRUCTIONS\n${aiSettings.systemPrompt}`;
    }

    // ── Build Gemini contents ──────────────────────────────────────────────────
    const WELCOME_TEXT =
      "Hi! I'm your MediFind AI Assistant. I can help with medical questions, hospital recommendations, blood bank guidance, donor eligibility, and site navigation.";

    const contents = data.messages.map((msg, idx) => {
      let text = msg.content;
      if (idx === 0 && msg.role !== "user" && (text === "Hi!" || text.trim() === "")) {
        text = WELCOME_TEXT;
      }
      return {
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text }],
      };
    });

    // ── Retry loop over models AND API keys ────────────────────────────────────
    const models = [
      "gemini-2.5-flash",
      "gemini-3.5-flash",
      "gemini-2.0-flash-lite",
      "gemini-flash-latest",
    ];
    let lastError = "";

    for (const apiKey of apiKeys) {
      for (const model of models) {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

        try {
          // 15 second timeout per request to prevent indefinite loading
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 15000);

          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              system_instruction: {
                parts: [{ text: systemInstruction }],
              },
              contents,
              generationConfig: {
                temperature: 0.7,
                topP: 0.95,
                topK: 40,
                maxOutputTokens: 2048,
              },
            }),
          });

          clearTimeout(timeoutId);

          if (res.ok) {
            const json = await res.json();
            const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

            if (text.trim()) {
              return { response: text };
            }

            console.warn(`[Chat] Empty response from model ${model}`);
            lastError = "AI service returned empty text.";
          } else {
            const errText = await res.text();
            lastError = `HTTP ${res.status}: ${errText.slice(0, 200)}`;
            console.warn(`[Chat] API error (${model}): ${res.status}`);

            // If 429 quota error, continue to next API key or model
            if (res.status === 429) {
              await sleep(500);
              continue;
            }
          }
        } catch (err: unknown) {
          if (err instanceof Error && err.name === "AbortError") {
            lastError = "Request timed out (15s limit reached).";
            console.warn(`[Chat] Timeout on model ${model}`);
          } else {
            lastError = err instanceof Error ? err.message : "Network error";
            console.warn(`[Chat] Fetch error on model ${model}:`, lastError);
          }
        }
      }
    }

    console.error("[Chat] All retries exhausted. Last error:", lastError);
    return {
      response:
        "I'm sorry, I couldn't reach the AI service right now. Please check your internet connection or try asking again in a moment.",
      errorLog: lastError,
    };
  });
