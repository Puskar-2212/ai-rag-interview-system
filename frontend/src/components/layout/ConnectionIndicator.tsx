import { useEffect, useState } from "react";

interface HealthResponse {
  status: "healthy" | "degraded";
  dependencies: Record<string, string>;
}

export function ConnectionIndicator() {
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const check = async (): Promise<void> => {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_BASE_URL ?? ""}/health`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Health check failed");
        const result: unknown = await response.json();
        if (
          typeof result === "object" &&
          result !== null &&
          "status" in result &&
          typeof result.status === "string" &&
          "dependencies" in result &&
          typeof result.dependencies === "object" &&
          result.dependencies !== null
        ) {
          setHealth({
            status: result.status === "healthy" ? "healthy" : "degraded",
            dependencies: Object.fromEntries(
              Object.entries(result.dependencies).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
            ),
          });
        } else {
          setHealth(null);
        }
      } catch {
        if (!controller.signal.aborted) setHealth(null);
      }
    };
    void check();
    const refresh = (): void => {
      void check();
    };
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const connected = health?.status === "healthy";
  const dependencyText = health
    ? Object.entries(health.dependencies).map(([name, status]) => `${name}: ${status}`).join(", ")
    : "API health endpoint unavailable";

  return (
    <div className="flex items-center gap-2 text-small text-text-muted" title={dependencyText} aria-label={`Connection ${connected ? "Connected" : "Unavailable"}. ${dependencyText}`}>
      <span aria-hidden="true" className={`size-2 rounded-pill ${connected ? "bg-success" : "bg-danger"}`} />
      <span className="sidebar-label">{connected ? "Connected" : "Unavailable"}</span>
    </div>
  );
}
