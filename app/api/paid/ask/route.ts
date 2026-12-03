/** 单次提问（1 点）。每次请求扣 1 点，历史消息有长度封顶。 */
import { getPaidAiConfig } from '@/lib/ai/config';
import { buildInterpretMessages } from '@/lib/ai/prompts';
import { streamChat, UpstreamError } from '@/lib/ai/stream';
import { consume, refund } from '@/lib/wallet/store';
import { deviceIdFrom, SSE_HEADERS } from '@/lib/wallet/http';
import type { ZiweiChart } from '@/lib/ziwei/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_TOTAL_INPUT = 12_000;

function badChart(chart: unknown): boolean {
  return !chart || typeof chart !== 'object' || !Array.isArray((chart as ZiweiChart).palaces)
    || (chart as ZiweiChart).palaces.length !== 12;
}

function inputTooLarge(messages: unknown): boolean {
  if (!Array.isArray(messages)) return false;
  let total = 0;
  for (const m of messages) {
    if (m && typeof m === 'object' && typeof (m as { content?: unknown }).content === 'string') {
      total += (m as { content: string }).content.length;
    }
  }
  return total > MAX_TOTAL_INPUT;
}

export async function POST(req: Request) {
  const deviceId = deviceIdFrom(req);
  if (!deviceId) return Response.json({ error: '缺少设备标识' }, { status: 400 });

  const config = getPaidAiConfig('fast');
  if (!config) return Response.json({ error: 'AI 服务未配置' }, { status: 503 });

  let body: { chart?: ZiweiChart; messages?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '请求体不是合法 JSON' }, { status: 400 });
  }
  if (badChart(body.chart)) return Response.json({ error: '命盘数据不完整' }, { status: 400 });
  if (inputTooLarge(body.messages)) {
    return Response.json({ error: '对话过长，请开一个新的提问' }, { status: 413 });
  }

  const charge = process.env.BUYOUT === '1' ? null : await consume(deviceId, 'ask');
  if (charge && !charge.ok) {
    return Response.json({ error: charge.error, balance: charge.balance }, { status: 402 });
  }

  try {
    const stream = await streamChat(config, buildInterpretMessages(body.chart as ZiweiChart, body.messages), {
      maxTokens: 1200,
      signal: req.signal,
    });
    return new Response(stream, { headers: SSE_HEADERS });
  } catch (err) {
    if (charge?.taken) await refund(deviceId, charge.taken);
    const tail = charge ? '，已退回点数' : '';
    if (err instanceof UpstreamError) {
      console.error('[paid/ask] upstream', err.status, err.detail);
      return Response.json({ error: `AI 服务返回错误${tail}` }, { status: 502 });
    }
    console.error('[paid/ask]', err);
    return Response.json({ error: `AI 请求失败${tail}` }, { status: 500 });
  }
}
