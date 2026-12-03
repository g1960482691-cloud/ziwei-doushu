/** 管理端：生成 / 列出 / 作废邀请码。仅本机使用。 */
import { NextRequest } from 'next/server';
import {
  allDevices, deleteCodes, generateCodes, getAdminToken, listCodes, revokeCode,
} from '@/lib/wallet/store';
import { TIERS, type Tier } from '@/lib/wallet/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function authorized(req: NextRequest): Promise<boolean> {
  const expected = await getAdminToken();
  const provided = req.headers.get('x-admin-token')?.trim() ?? '';
  return provided.length > 0 && provided === expected;
}

/** 客户版不提供后台：整个管理接口直接 404。 */
function adminDisabled(): Response | null {
  if (process.env.CUSTOMER_BUILD === '1') {
    return Response.json({ error: 'Not Found' }, { status: 404 });
  }
  return null;
}

export async function GET(req: NextRequest) {
  const off = adminDisabled();
  if (off) return off;
  if (!(await authorized(req))) return Response.json({ error: '管理令牌无效' }, { status: 401 });
  const [codes, devices] = await Promise.all([listCodes(), allDevices()]);

  const issued = codes.filter(c => !c.revoked);
  const summary = {
    codes: codes.length,
    redeemed: codes.filter(c => c.redeemedBy).length,
    revoked: codes.filter(c => c.revoked).length,
    revenue: Number(issued.filter(c => c.redeemedBy).reduce((n, c) => n + c.price, 0).toFixed(2)),
    pointsIssued: issued.reduce((n, c) => n + c.points, 0),
    pointsRemaining: devices.reduce(
      (n, d) => n + d.lots.filter(l => l.expiresAt === null || new Date(l.expiresAt).getTime() > Date.now())
        .reduce((m, l) => m + l.points, 0),
      0,
    ),
  };

  return Response.json({ codes, devices, summary });
}

export async function POST(req: NextRequest) {
  const off = adminDisabled();
  if (off) return off;
  if (!(await authorized(req))) return Response.json({ error: '管理令牌无效' }, { status: 401 });

  let body: { tier?: string; count?: number; note?: string; validDays?: number | null; points?: number };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '请求体不是合法 JSON' }, { status: 400 });
  }

  const tier = body.tier as Tier;
  if (!TIERS[tier]) return Response.json({ error: '未知的面额类型' }, { status: 400 });
  if (body.points !== undefined && (!Number.isFinite(body.points) || body.points <= 0 || body.points > 10000)) {
    return Response.json({ error: '自定义点数需在 1–10000 之间' }, { status: 400 });
  }
  if (body.validDays !== undefined && body.validDays !== null
    && (!Number.isFinite(body.validDays) || body.validDays <= 0 || body.validDays > 3650)) {
    return Response.json({ error: '有效期需在 1–3650 天之间' }, { status: 400 });
  }

  const created = await generateCodes({
    tier,
    count: body.count ?? 1,
    note: body.note,
    validDays: body.validDays,
    points: body.points,
  });
  return Response.json({ created });
}

export async function PATCH(req: NextRequest) {
  const off = adminDisabled();
  if (off) return off;
  if (!(await authorized(req))) return Response.json({ error: '管理令牌无效' }, { status: 401 });

  let body: { action?: string; code?: string; codes?: string[]; deviceId?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '请求体不是合法 JSON' }, { status: 400 });
  }

  if (body.action === 'revoke' && body.code) {
    const rec = await revokeCode(body.code);
    if (!rec) return Response.json({ error: '邀请码不存在' }, { status: 404 });
    return Response.json({ code: rec });
  }

  if (body.action === 'delete' && Array.isArray(body.codes)) {
    const deleted = await deleteCodes(body.codes);
    return Response.json({ deleted });
  }

  return Response.json({ error: '未知操作' }, { status: 400 });
}
