import { useEffect, useState } from "react";
import { getHealth } from "../../lib/api/health";
import type { Health } from "../../lib/api/schemas";

export function ConnectionIndicator() {
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const check = async (): Promise<void> => {
      try {
        setHealth(await getHealth(controller.signal));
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
    <div className="flex items-center gap-2 text-small text-text-muted" title={dependencyText} aria-label={`Connection ${connected ? "Connected" : "Unavailable"}. ${dependencyText}`} tabIndex={0}>
      <span aria-hidden="true" className={`size-2 rounded-pill ${connected ? "bg-success" : "bg-danger"}`} />
      <span className="sidebar-label">{connected ? "Connected" : "Unavailable"}</span>
    </div>
  );
}
