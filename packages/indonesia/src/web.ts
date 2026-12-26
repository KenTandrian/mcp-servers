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

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="0.75" y="0.75" width="62.5" height="62.5" rx="13.5" fill="#18181b" stroke="#27272a" stroke-width="1.5"/><rect x="17.5" y="15" width="5.5" height="5.5" rx="1" fill="#dc2626"/><path d="M14 26h8.8v17h3.2v4.5H13.5V43h4.3V30.5H14V26z" fill="#fafafa"/><path d="M44.5 14.5h5.2V47.5h-5v-3.2c-1.5 2.4-3.9 3.7-7 3.7-5.5 0-9.2-4.3-9.2-10.9 0-6.6 3.7-10.9 9.2-10.9 3 0 5.3 1.2 6.8 3.4V14.5zm0 22.6c0-4-2.1-6.5-5.5-6.5-3.3 0-5.4 2.5-5.4 6.5s2.1 6.5 5.4 6.5c3.4 0 5.5-2.5 5.5-6.5z" fill="#fafafa"/></svg>`;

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
