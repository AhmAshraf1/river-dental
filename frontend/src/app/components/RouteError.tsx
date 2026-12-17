import { useEffect } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { captureError } from "../../lib/monitor";

export default function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  useEffect(() => {
    if (!notFound) captureError(error);
  }, [error, notFound]);

  return <ErrorView notFound={notFound} />;
}

/** Rendered directly by the "*" catch-all route (not via an error boundary). */
export function NotFoundPage() {
  return <ErrorView notFound />;
}

function ErrorView({ notFound }: { notFound: boolean }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: "#0C1B33" }}>
      <div className="max-w-md text-center">
        <div className="text-6xl font-bold mb-4" style={{ color: "#C9A84C" }}>
          {notFound ? "404" : "Oops"}
        </div>
        <h1 className="text-2xl font-semibold text-white mb-3">
          {notFound ? "Page not found" : "Something went wrong"}
        </h1>
        <p className="text-sm mb-8" style={{ color: "#9FB0CC" }}>
          {notFound
            ? "The page you are looking for does not exist or has moved."
            : "An unexpected error occurred. Please try again, or head back to the home page."}
        </p>
        <div className="flex items-center justify-center gap-3">
          {!notFound && (
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold border"
              style={{ borderColor: "#C9A84C", color: "#C9A84C" }}
            >
              Reload
            </button>
          )}
          <Link
            to="/"
            className="px-5 py-2.5 rounded-lg text-sm font-semibold"
            style={{ background: "#C9A84C", color: "#0C1B33" }}
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
