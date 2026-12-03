/** 钱包：查余额（GET）与兑换邀请码（POST）。 */
import { getBalance, redeem } from '@/lib/wallet/store';
import { deviceIdFrom } from '@/lib/wallet/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const deviceId = deviceIdFrom(req);
  if (!deviceId) return Response.json({ error: '缺少设备标识' }, { status: 400 });
  return Response.json({ balance: await getBalance(deviceId) });
}

export async function POST(req: Request) {
  const deviceId = deviceIdFrom(req);
  if (!deviceId) return Response.json({ error: '缺少设备标识' }, { status: 400 });

  let body: { code?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '请求体不是合法 JSON' }, { status: 400 });
  }
  if (typeof body.code !== 'string' || !body.code.trim()) {
    return Response.json({ error: '请输入邀请码' }, { status: 400 });
  }

  const result = await redeem(body.code, deviceId);
  if (!result.ok) return Response.json({ error: result.error }, { status: 400 });
  return Response.json({ credited: result.credited, balance: result.balance });
}
