import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import {
  ALL_MODULES,
  createIndonesiaMcpServer,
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

export function handleHealthRequest(req: Request): Response {
  const url = new URL(req.url);
  const mcpUrl = `${url.origin}/mcp`;

  return new Response(
    JSON.stringify(
      {
        name: '@kentandrian/indonesia-mcp',
        version: INDONESIA_MCP_VERSION,
        status: 'ok',
        transport: 'streamable-http',
        endpoint: mcpUrl,
        modules: ALL_MODULES,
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
        ...CORS_HEADERS,
      },
    },
  );
}

export async function handleMcpRequest(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(req.url);
  const modules = parseModules(url.searchParams.get('modules'));

  const server = createIndonesiaMcpServer(modules);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);
  try {
    const res = await transport.handleRequest(req);
    return withCors(res);
  } finally {
    await transport.close();
    await server.close();
  }
}
