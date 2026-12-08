import { Router } from 'express';

/**
 * Prometheus metrics endpoint.
 * Exposes a simple text-based metrics format for Prometheus scraping.
 * In production, use the `prom-client` library for full metric support.
 */

const metricsRouter = Router();

// In-memory counters (reset on restart — suitable for dev/demo; use a real
// metrics store in production).
let httpRequestsTotal = 0;
let httpRequestsByStatus: Record<number, number> = {};

export function recordRequest(statusCode: number): void {
  httpRequestsTotal += 1;
  httpRequestsByStatus[statusCode] = (httpRequestsByStatus[statusCode] ?? 0) + 1;
}

metricsRouter.get('/metrics', (_req, res) => {
  const lines: string[] = [];
  lines.push('# HELP notion_todo_http_requests_total Total number of HTTP requests.');
  lines.push('# TYPE notion_todo_http_requests_total counter');
  lines.push(`notion_todo_http_requests_total ${httpRequestsTotal}`);

  for (const [status, count] of Object.entries(httpRequestsByStatus)) {
    lines.push(
      `# HELP notion_todo_http_requests_by_status HTTP requests by status code.`,
    );
    lines.push('# TYPE notion_todo_http_requests_by_status counter');
    lines.push(
      `notion_todo_http_requests_by_status{status="${status}"} ${count}`,
    );
  }

  lines.push('# HELP notion_todo_build_info Build information.');
  lines.push('# TYPE notion_todo_build_info gauge');
  lines.push(`notion_todo_build_info{version="1.0.0"} 1`);

  res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
  res.status(200).send(lines.join('\n') + '\n');
});

export { metricsRouter };