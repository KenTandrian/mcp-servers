export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSec: number;
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const DEFAULT_LIMIT = 30;
const DEFAULT_WINDOW_SEC = 60;
const MAX_MEMORY_KEYS = 1_000;

const memoryStore = new Map<string, MemoryBucket>();

export function extractClientIp(req: Request): string {
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  return 'unknown';
}

function isLocalhost(ip: string): boolean {
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

export function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowSec: number,
  now = Date.now(),
): RateLimitResult {
  const existing = memoryStore.get(key);
  if (!existing || now >= existing.resetAt) {
    if (memoryStore.size >= MAX_MEMORY_KEYS) {
      const oldestKey = memoryStore.keys().next().value;
      if (oldestKey !== undefined) memoryStore.delete(oldestKey);
    }
    const resetAt = now + windowSec * 1000;
    memoryStore.set(key, { count: 1, resetAt });
    return { allowed: true, limit, remaining: Math.max(0, limit - 1), resetSec: windowSec };
  }

  existing.count += 1;
  const resetSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= limit,
    limit,
    remaining: Math.max(0, limit - existing.count),
    resetSec,
  };
}

async function checkUpstashRateLimit(
  key: string,
  limit: number,
  windowSec: number,
  url: string,
  token: string,
): Promise<RateLimitResult> {
  const baseUrl = url.replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([
      ['INCR', key],
      ['EXPIRE', key, String(windowSec), 'NX'],
      ['TTL', key],
    ]),
    signal: AbortSignal.timeout(2_000),
  });

  if (!res.ok) {
    throw new Error(`Upstash pipeline HTTP ${res.status}`);
  }

  const results = (await res.json()) as Array<{ result?: number }>;
  const count = Number(results[0]?.result ?? 1);
  const ttl = Number(results[2]?.result ?? windowSec);
  const resetSec = ttl > 0 ? ttl : windowSec;

  return {
    allowed: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    resetSec,
  };
}

export async function checkRateLimit(req: Request): Promise<RateLimitResult> {
  const limit = Number(process.env.MCP_RATE_LIMIT_MAX ?? DEFAULT_LIMIT);
  const windowSec = Number(process.env.MCP_RATE_LIMIT_WINDOW_SEC ?? DEFAULT_WINDOW_SEC);
  const ip = extractClientIp(req);

  if (isLocalhost(ip)) {
    return { allowed: true, limit, remaining: limit, resetSec: windowSec };
  }

  const key = `rl:id-mcp:${ip}`;
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      return await checkUpstashRateLimit(key, limit, windowSec, upstashUrl, upstashToken);
    } catch {
      // Fall back to in-memory limiter if Redis is transiently unavailable.
    }
  }

  return checkMemoryRateLimit(key, limit, windowSec);
}

export function rateLimitHeaders(rl: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(rl.limit),
    'X-RateLimit-Remaining': String(rl.remaining),
    'X-RateLimit-Reset': String(rl.resetSec),
  };
  if (!rl.allowed) {
    headers['Retry-After'] = String(rl.resetSec);
  }
  return headers;
}
