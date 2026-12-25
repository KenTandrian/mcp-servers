#!/usr/bin/env node
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import {
  handleFaviconRequest,
  handleHealthRequest,
  handleMcpRequest,
  handleOgImageRequest,
} from './web.js';

async function toWebRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host ?? '127.0.0.1';
  const forwardedProto = req.headers['x-forwarded-proto'];
  const proto =
    typeof forwardedProto === 'string' ? forwardedProto.split(',')[0]?.trim() || 'http' : 'http';
  const url = `${proto}://${host}${req.url ?? '/'}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else if (v !== undefined) {
      headers.set(k, v);
    }
  }

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  const body = hasBody ? (Readable.toWeb(req) as BodyInit) : undefined;
  const init: RequestInit & { duplex?: 'half' } = {
    method: req.method,
    headers,
    body,
  };
  if (hasBody) init.duplex = 'half';

  return new Request(url, init);
}

async function sendWebResponse(res: ServerResponse, webRes: Response): Promise<void> {
  res.statusCode = webRes.status;
  webRes.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  const buf = Buffer.from(await webRes.arrayBuffer());
  res.end(buf);
}

export function createIndonesiaHttpServer() {
  return createServer(async (req, res) => {
    try {
      const webReq = await toWebRequest(req);
      const pathname = new URL(webReq.url).pathname;

      if (pathname === '/mcp' || pathname === '/api/mcp') {
        await sendWebResponse(res, await handleMcpRequest(webReq));
        return;
      }

      if (pathname === '/og.png') {
        await sendWebResponse(res, handleOgImageRequest());
        return;
      }

      if (pathname === '/favicon.svg' || pathname === '/favicon.ico') {
        await sendWebResponse(res, handleFaviconRequest());
        return;
      }

      if (pathname === '/' || pathname === '/health' || pathname === '/api/index') {
        await sendWebResponse(res, handleHealthRequest(webReq));
        return;
      }

      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Not found. Use /mcp for MCP Streamable HTTP.' }));
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  });
}

const isMain =
  process.argv[1] !== undefined &&
  (process.argv[1].endsWith('/http.js') || process.argv[1].endsWith('/http.ts'));

if (isMain) {
  const port = Number(process.env.PORT ?? 3000);
  const server = createIndonesiaHttpServer();
  server.listen(port, () => {
    console.log(`indonesia-mcp listening on http://127.0.0.1:${port}/mcp`);
  });
}
