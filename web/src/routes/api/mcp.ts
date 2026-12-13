import { createFileRoute } from "@tanstack/react-router";
import { handleMcpRequest } from "@/lib/mcp/server";

const handler = ({ request }: { request: Request }) =>
  handleMcpRequest(request);

export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      POST: handler,
      GET: handler,
      OPTIONS: handler,
    },
  },
});
