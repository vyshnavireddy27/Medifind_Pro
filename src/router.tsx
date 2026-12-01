import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: ({ error }) => {
      console.error("Router defaultErrorComponent caught:", error);
      return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
          <div className="max-w-md w-full">
            <h1 className="text-2xl font-semibold mb-4 text-left text-foreground">
              Something went wrong
            </h1>
            <div className="rounded-md border border-border bg-muted/40 p-4 text-left text-sm">
              <div className="space-y-2">
                <p className="font-medium text-destructive">Error Loading Page</p>
                <p>An unexpected error occurred. Please try again or refresh the page.</p>
              </div>
            </div>
          </div>
        </div>
      );
    },
    defaultNotFoundComponent: () => {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
          <div className="max-w-md text-center">
            <h1 className="text-7xl font-bold text-foreground">404</h1>
            <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              The page you're looking for doesn't exist or has been moved.
            </p>
            <div className="mt-6">
              <a
                href="/"
                className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Go home
              </a>
            </div>
          </div>
        </div>
      );
    },
  });

  return router;
};
