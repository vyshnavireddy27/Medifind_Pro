import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import {
  getDonorSessionFromCookie,
  getHospitalSessionFromCookie,
  getAdminSessionFromCookie,
} from "./session.server";

// ─── Input schema ─────────────────────────────────────────────────────────────
const feedbackSchema = z.object({
  name: z.string().max(100).optional().default(""),
  email: z
    .string()
    .max(200)
    .optional()
    .default("")
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), { message: "Invalid email format" }),
  category: z.string().max(100).optional().default(""),
  rating: z.number().int().min(0).max(5).optional().default(0),
  message: z.string().min(10, "Feedback must be at least 10 characters").max(5000),
  featureIdea: z.string().max(2000).optional().default(""),
  selectedTags: z.array(z.string().max(100)).max(20).optional().default([]),
});

// ─── Feedback data type ────────────────────────────────────────────────────────
export type FeedbackEntry = {
  id: string;
  userId?: string;
  name: string;
  email: string;
  category: string;
  rating: number;
  message: string;
  featureIdea: string;
  selectedTags: string[];
  createdAt: string;
  updatedAt?: string;
  status: "new" | "reviewed" | "planned" | "resolved";
};

// ─── Storage helper (local file — swap this for a real DB call when ready) ────
function getFeedbackFilePath(): string {
  // Store in project root so it persists across dev restarts
  return path.resolve(process.cwd(), "feedback.json");
}

function saveFeedbackToFile(entry: FeedbackEntry): void {
  const filePath = getFeedbackFilePath();
  let existing: FeedbackEntry[] = [];

  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      existing = JSON.parse(raw) as FeedbackEntry[];
      if (!Array.isArray(existing)) existing = [];
    } catch (_) {
      existing = [];
    }
  }

  existing.push(entry);
  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), "utf-8");
}

// ─── Server functions ──────────────────────────────────────────────────────────
export const submitFeedback = createServerFn({ method: "POST" })
  .inputValidator(feedbackSchema)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      // Sanitize strings (trim whitespace, remove null bytes)
      const sanitize = (s: string) => s.trim().replace(/\0/g, "");

      // Resolve user ID if logged in
      let userId = "";
      try {
        const donor = getDonorSessionFromCookie();
        if (donor) {
          userId = donor.id;
        } else {
          const hosp = getHospitalSessionFromCookie();
          if (hosp) {
            userId = hosp.id;
          } else {
            const admin = getAdminSessionFromCookie();
            if (admin) {
              userId = admin.id;
            }
          }
        }
      } catch (err) {
        console.warn("[Feedback] Session lookup failed:", err);
      }

      const entry: FeedbackEntry = {
        id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        userId: userId || undefined,
        name: sanitize(data.name ?? ""),
        email: sanitize(data.email ?? ""),
        category: sanitize(data.category ?? ""),
        rating: data.rating ?? 0,
        message: sanitize(data.message),
        featureIdea: sanitize(data.featureIdea ?? ""),
        selectedTags: (data.selectedTags ?? []).map(sanitize),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: "new",
      };

      // Persist to local file
      saveFeedbackToFile(entry);

      console.log(
        `[Feedback] Saved entry ${entry.id} — category: "${entry.category}", rating: ${entry.rating}, userId: "${entry.userId || "none"}"`,
      );
      return { success: true, id: entry.id };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      console.error("[Feedback] Failed to save feedback:", message);
      return { success: false, error: "storage_error" };
    }
  });

export const getAdminFeedbackList = createServerFn({ method: "GET" })
  .handler(async (): Promise<FeedbackEntry[]> => {
    const filePath = getFeedbackFilePath();
    if (!fs.existsSync(filePath)) return [];
    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      const list = JSON.parse(raw) as FeedbackEntry[];
      if (!Array.isArray(list)) return [];
      // Sort newest first
      return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (_) {
      return [];
    }
  });

export const updateFeedbackStatus = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string(), status: z.enum(["new", "reviewed", "planned", "resolved"]) }))
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    const filePath = getFeedbackFilePath();
    if (!fs.existsSync(filePath)) return { success: false, error: "file_not_found" };
    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      const list = JSON.parse(raw) as FeedbackEntry[];
      if (!Array.isArray(list)) return { success: false, error: "invalid_data" };
      const item = list.find((fb) => fb.id === data.id);
      if (!item) return { success: false, error: "not_found" };
      item.status = data.status;
      item.updatedAt = new Date().toISOString();
      fs.writeFileSync(filePath, JSON.stringify(list, null, 2), "utf-8");
      return { success: true };
    } catch (err) {
      return { success: false, error: "error_saving" };
    }
  });

export const deleteFeedback = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string() }))
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    const filePath = getFeedbackFilePath();
    if (!fs.existsSync(filePath)) return { success: false, error: "file_not_found" };
    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      const list = JSON.parse(raw) as FeedbackEntry[];
      if (!Array.isArray(list)) return { success: false, error: "invalid_data" };
      const index = list.findIndex((fb) => fb.id === data.id);
      if (index === -1) return { success: false, error: "not_found" };
      list.splice(index, 1);
      fs.writeFileSync(filePath, JSON.stringify(list, null, 2), "utf-8");
      return { success: true };
    } catch (err) {
      return { success: false, error: "error_saving" };
    }
  });

