import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { renderLandingHtml } from './landing.js';
import { OG_IMAGE_PNG } from './og-image.js';
import { checkRateLimit, rateLimitHeaders } from './rate-limit.js';
import {
  ALL_MODULES,
  createIndonesiaMcpServer,
  DEFAULT_REMOTE_MODULES,
  INDONESIA_MCP_VERSION,
  parseModules,
} from './server.js';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><clipPath id="r"><rect width="32" height="32" rx="7"/></clipPath><g clip-path="url(#r)"><rect width="32" height="16" fill="#C81E1E"/><rect y="16" width="32" height="16" fill="#FAFAF8"/></g><rect x="0.5" y="0.5" width="31" height="31" rx="6.5" fill="none" stroke="#171717" stroke-opacity="0.14"/></svg>`;

export function handleFaviconRequest(): Response {
  return new Response(FAVICON_SVG, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400, immutable',
    },
  });
}

export function handleOgImageRequest(): Response {
  return new Response(OG_IMAGE_PNG, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

export function handleHealthRequest(req: Request): Response {
  const url = new URL(req.url);
  const accept = req.headers.get('accept') ?? '';
  const isHealthEndpoint = url.pathname === '/health';
  const wantsJson =
    isHealthEndpoint || (accept.includes('application/json') && !accept.includes('text/html'));

  if (!wantsJson) {
    return new Response(renderLandingHtml(url.origin), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        Vary: 'Accept',
      },
    });
  }

  const mcpUrl = `${url.origin}/mcp`;

  return new Response(
    JSON.stringify(
      {
        name: '@kentandrian/indonesia-mcp',
        version: INDONESIA_MCP_VERSION,
        status: 'ok',
        transport: 'streamable-http',
        endpoint: mcpUrl,
        defaultModules: DEFAULT_REMOTE_MODULES,
        allModules: ALL_MODULES,
        filtering: `${mcpUrl}?modules=transit,weather,finance,news`,
        quickStart: {
          mcpServers: {
            indonesia: {
              serverUrl: mcpUrl,
            },
          },
        },
      },
      null,
      2,
    ),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        Vary: 'Accept',
        ...CORS_HEADERS,
      },
    },
  );
}

export async function handleMcpRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Method not allowed.' },
        id: null,
      }),
      {
        status: 405,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Allow: 'POST, OPTIONS',
          ...CORS_HEADERS,
        },
      },
    );
  }

  const rl = await checkRateLimit(req);
  const rlHeaders = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        error: {
          code: -32029,
          message: `Rate limit exceeded (${rl.limit} requests/min). Retry in ${rl.resetSec}s.`,
        },
        id: null,
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          ...CORS_HEADERS,
          ...rlHeaders,
        },
      },
    );
  }

  const startMs = Date.now();
  let rpcMethod: string | undefined;
  let toolName: string | undefined;
  try {
    const body = (await req.clone().json()) as {
      method?: unknown;
      params?: { name?: unknown };
    };
    if (typeof body?.method === 'string') rpcMethod = body.method;
    if (rpcMethod === 'tools/call' && typeof body?.params?.name === 'string') {
      toolName = body.params.name;
    }
  } catch {
    // Non-JSON or batch payload; transport will handle validation.
  }

  const url = new URL(req.url);
  const modules = parseModules(url.searchParams.get('modules'), DEFAULT_REMOTE_MODULES);

  const server = createIndonesiaMcpServer(modules);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);
  try {
    const res = await transport.handleRequest(req);
    const corsRes = withCors(res);
    const headers = new Headers(corsRes.headers);
    for (const [k, v] of Object.entries(rlHeaders)) {
      headers.set(k, v);
    }
    console.info(
      JSON.stringify({
        event: 'mcp_request',
        method: rpcMethod ?? 'unknown',
        ...(toolName ? { tool: toolName } : {}),
        status: corsRes.status,
        durationMs: Date.now() - startMs,
        moduleCount: modules.length,
      }),
    );
    return new Response(corsRes.body, {
      status: corsRes.status,
      statusText: corsRes.statusText,
      headers,
    });
  } finally {
    await transport.close();
    await server.close();
  }
}
