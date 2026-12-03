/** 缘分合盘（20 点）。 */
import { getPaidAiConfig } from '@/lib/ai/config';
import { buildHemingMessages } from '@/lib/ai/prompts';
import { streamChat, UpstreamError } from '@/lib/ai/stream';
import { consume, refund } from '@/lib/wallet/store';
import { deviceIdFrom, SSE_HEADERS } from '@/lib/wallet/http';
import type { ZiweiChart } from '@/lib/ziwei/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function badChart(chart: unknown): boolean {
  return !chart || typeof chart !== 'object' || !Array.isArray((chart as ZiweiChart).palaces)
    || (chart as ZiweiChart).palaces.length !== 12;
}

export async function POST(req: Request) {
  const deviceId = deviceIdFrom(req);
  if (!deviceId) return Response.json({ error: '缺少设备标识' }, { status: 400 });

  const config = getPaidAiConfig('fast');
  if (!config) return Response.json({ error: 'AI 服务未配置' }, { status: 503 });

  let body: { chartA?: ZiweiChart; chartB?: ZiweiChart; question?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '请求体不是合法 JSON' }, { status: 400 });
  }
  if (badChart(body.chartA) || badChart(body.chartB)) {
    return Response.json({ error: '命盘数据不完整' }, { status: 400 });
  }

  const charge = process.env.BUYOUT === '1' ? null : await consume(deviceId, 'heming');
  if (charge && !charge.ok) {
    return Response.json({ error: charge.error, balance: charge.balance }, { status: 402 });
  }

  try {
    const stream = await streamChat(
      config,
      buildHemingMessages(body.chartA as ZiweiChart, body.chartB as ZiweiChart, body.question),
      { signal: req.signal, maxTokens: 1800 },
    );
    return new Response(stream, { headers: SSE_HEADERS });
  } catch (err) {
    if (charge?.taken) await refund(deviceId, charge.taken);
    const tail = charge ? '，已退回点数' : '';
    if (err instanceof UpstreamError) {
      console.error('[paid/heming] upstream', err.status, err.detail);
      return Response.json({ error: `AI 服务返回错误${tail}` }, { status: 502 });
    }
    console.error('[paid/heming]', err);
    return Response.json({ error: `AI 请求失败${tail}` }, { status: 500 });
  }
}
