import { getAiConfig } from '@/lib/ai/config';
import { buildInterpretMessages } from '@/lib/ai/prompts';
import { streamChat, UpstreamError } from '@/lib/ai/stream';
import type { ZiweiChart } from '@/lib/ziwei/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
};

function badChart(chart: unknown): boolean {
  return !chart || typeof chart !== 'object' || !Array.isArray((chart as ZiweiChart).palaces)
    || (chart as ZiweiChart).palaces.length !== 12;
}

export async function POST(req: Request) {
  const config = getAiConfig();
  if (!config) {
    return Response.json(
      { error: 'AI 服务未配置：在 .env.local 里设置 AI_PROVIDER 与对应 API Key 后重启' },
      { status: 503 },
    );
  }

  let body: { chart?: ZiweiChart; messages?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '请求体不是合法 JSON' }, { status: 400 });
  }
  if (badChart(body.chart)) {
    return Response.json({ error: '命盘数据不完整' }, { status: 400 });
  }

  try {
    const stream = await streamChat(config, buildInterpretMessages(body.chart as ZiweiChart, body.messages), {
      signal: req.signal,
    });
    return new Response(stream, { headers: SSE_HEADERS });
  } catch (err) {
    if (err instanceof UpstreamError) {
      console.error('[interpret] upstream', err.status, err.detail);
      return Response.json({ error: 'AI 服务返回错误', upstreamStatus: err.status }, { status: 502 });
    }
    console.error('[interpret]', err);
    return Response.json({ error: 'AI 请求失败' }, { status: 500 });
  }
}
