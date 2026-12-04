import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

export const server = setupServer(
  http.get("*/health", () => HttpResponse.json({ status: "healthy", dependencies: { postgres: "healthy", redis: "healthy", qdrant: "healthy" } })),
  http.get("*/api/v1/documents", ({ request }) => {
    const url = new URL(request.url);
    return HttpResponse.json({ items: [], total: 0, limit: Number(url.searchParams.get("limit")), offset: Number(url.searchParams.get("offset")) });
  }),
);
