import { createFileRoute } from "@tanstack/react-router";
import { updateFeedbackStatus, deleteFeedback } from "@/lib/feedback.functions";

export const Route = createFileRoute("/api/admin/feedback/$id")({
  server: {
    handlers: {
      PATCH: async ({ params, request }) => {
        try {
          const { id } = params;
          const body = await request.json().catch(() => ({}));
          const status = body.status || "reviewed";
          
          const result = await updateFeedbackStatus({ data: { id, status } });
          if (result.success) {
            return new Response(JSON.stringify(result), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          } else {
            return new Response(JSON.stringify({ error: result.error || "Failed to update feedback" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message || "Failed to update feedback" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
      DELETE: async ({ params }) => {
        try {
          const { id } = params;
          const result = await deleteFeedback({ data: { id } });
          if (result.success) {
            return new Response(JSON.stringify(result), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            });
          } else {
            return new Response(JSON.stringify({ error: result.error || "Failed to delete feedback" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }
        } catch (err: any) {
          return new Response(JSON.stringify({ error: err.message || "Failed to delete feedback" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
