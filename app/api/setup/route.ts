/** 客户版：设置 / 查看 API 密钥。仅买断版可用。 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { getPaidAiConfig } from '@/lib/ai/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DIR = path.join(process.cwd(), 'data');
const FILE = path.join(DIR, 'ai-key.txt');

function disabled(): boolean {
  return process.env.CUSTOMER_BUILD !== '1';
}

export async function GET() {
  if (disabled()) return Response.json({ error: 'Not Found' }, { status: 404 });
  try {
    const key = (await fs.readFile(FILE, 'utf8')).trim();
    return Response.json({ hasKey: key.length > 0, hint: key ? `${key.slice(0, 5)}…${key.slice(-4)}` : '' });
  } catch {
    return Response.json({ hasKey: false, hint: '' });
  }
}

export async function POST(req: Request) {
  if (disabled()) return Response.json({ error: 'Not Found' }, { status: 404 });

  let body: { key?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '请求体不是合法 JSON' }, { status: 400 });
  }

  const key = typeof body.key === 'string' ? body.key.trim() : '';
  if (!key.startsWith('sk-') || key.length < 20) {
    return Response.json({ error: '密钥格式不对，应以 sk- 开头' }, { status: 400 });
  }

  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(FILE, key, 'utf8');

  const config = getPaidAiConfig('fast');
  if (!config) {
    await fs.rm(FILE, { force: true });
    return Response.json({ error: 'AI 服务配置缺失' }, { status: 500 });
  }

  try {
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: config.model,
        messages: [{ role: 'user', content: 'reply OK' }],
        max_tokens: 2,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      await fs.rm(FILE, { force: true });
      const invalid = /invalid|authentication/i.test(detail);
      return Response.json(
        { error: invalid ? '密钥无效，请检查是否复制完整' : '密钥验证失败，请确认已充值后再试' },
        { status: 400 },
      );
    }
  } catch {
    // 验证超时不阻塞保存，留待首次使用时报错
  }

  return Response.json({ ok: true });
}
