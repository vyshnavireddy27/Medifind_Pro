import { createFileRoute } from "@tanstack/react-router";
import { getAdminFeedbackList } from "@/lib/feedback.functions";

export const Route = createFileRoute("/api/admin/feedback")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const list = await getAdminFeedbackList();
          return new Response(JSON.stringify(list), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message || "Failed to fetch feedback" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
