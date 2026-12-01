import { createFileRoute } from "@tanstack/react-router";
import { submitFeedback } from "@/lib/feedback.functions";

export const Route = createFileRoute("/api/feedback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.json();
          const result = await submitFeedback({ data: body });
          if (result.success) {
            return new Response(JSON.stringify(result), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          } else {
            return new Response(JSON.stringify({ error: result.error || "Failed to submit feedback" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message || "Invalid request body" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
