'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { TIERS, type Tier, type CodeRecord, type DeviceRecord } from '@/lib/wallet/types';

interface Summary {
  codes: number;
  redeemed: number;
  revoked: number;
  revenue: number;
  pointsIssued: number;
  pointsRemaining: number;
}

const TOKEN_KEY = 'ziwei-admin-token';

const card: React.CSSProperties = {
  background: 'var(--bg-card)',
  border: '1px solid var(--bdr)',
  borderRadius: 'var(--r-lg)',
  padding: 20,
  boxShadow: 'var(--sh-sm)',
};

const input: React.CSSProperties = {
  width: '100%',
  padding: '9px 12px',
  border: '1px solid var(--bdr-med)',
  borderRadius: 'var(--r-sm)',
  background: 'var(--bg-0)',
  color: 'var(--tx-0)',
  fontSize: 14,
};

const label: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  color: 'var(--tx-3)',
  marginBottom: 6,
  letterSpacing: '0.04em',
};

const btn: React.CSSProperties = {
  padding: '8px 16px',
  borderRadius: 'var(--r-sm)',
  border: '1px solid var(--ac-bdr)',
  background: 'var(--ac-bg)',
  color: 'var(--ac)',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
};

const btnGhost: React.CSSProperties = {
  ...btn,
  border: '1px solid var(--bdr-med)',
  background: 'transparent',
  color: 'var(--tx-2)',
  fontWeight: 500,
};

export default function AdminPage() {
  const [token, setToken] = useState('');
  const [codes, setCodes] = useState<CodeRecord[]>([]);
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [tier, setTier] = useState<Tier>('trial');
  const [count, setCount] = useState(1);
  const [note, setNote] = useState('');
  const [validDays, setValidDays] = useState<string>('');
  const [customPoints, setCustomPoints] = useState<string>('');
  const [lastBatch, setLastBatch] = useState<CodeRecord[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    setToken(localStorage.getItem(TOKEN_KEY) ?? '');
  }, []);

  const call = useCallback(async (init: RequestInit & { method: string }) => {
    const res = await fetch('/api/admin/codes', {
      ...init,
      headers: { 'x-admin-token': token, 'content-type': 'application/json', ...(init.headers ?? {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      throw new Error('令牌无效或已更换。用记事本打开 app\\data\\.admin-token，复制里面的 32 位字符再试。');
    }
    if (!res.ok) throw new Error(data.error ?? `请求失败 (${res.status})`);
    return data;
  }, [token]);

  const refresh = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setError('');
    try {
      const data = await call({ method: 'GET' });
      setCodes(data.codes ?? []);
      setDevices(data.devices ?? []);
      setSummary(data.summary ?? null);
      localStorage.setItem(TOKEN_KEY, token);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [token, call]);

  useEffect(() => {
    if (token) void refresh();
  }, [token, refresh]);

  const generate = async () => {
    setBusy(true);
    setError('');
    try {
      const body: Record<string, unknown> = { tier, count, note };
      if (validDays.trim() !== '') body.validDays = Number(validDays);
      if (customPoints.trim() !== '') body.points = Number(customPoints);
      const data = await call({ method: 'POST', body: JSON.stringify(body) });
      setLastBatch(data.created ?? []);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (code: string) => {
    if (!confirm(`确认作废 ${code}？作废后无法撤销。`)) return;
    setBusy(true);
    try {
      await call({ method: 'PATCH', body: JSON.stringify({ action: 'revoke', code }) });
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy = (text: string) => navigator.clipboard?.writeText(text);

  const toggleAll = () => {
    setSelected(prev => (prev.size === codes.length ? new Set<string>() : new Set(codes.map(c => c.code))));
  };

  const toggleOne = (code: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const copySelected = () => {
    const list = codes.filter(c => selected.has(c.code)).map(c => c.code);
    if (list.length > 0) navigator.clipboard?.writeText(list.join('\n'));
  };

  const deleteSelected = async () => {
    if (selected.size === 0) return;
    if (!confirm(`确认删除选中的 ${selected.size} 条记录？\n\n签名码删掉记录后，已经发出去的码仍然有效。`)) return;
    setBusy(true);
    setError('');
    try {
      await call({ method: 'PATCH', body: JSON.stringify({ action: 'delete', codes: Array.from(selected) }) });
      setSelected(new Set());
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const tierOptions = useMemo(() => Object.values(TIERS), []);

  if (process.env.NEXT_PUBLIC_CUSTOMER_BUILD === '1') {
    return (
      <main style={{ maxWidth: 560, margin: '0 auto', padding: '120px 20px', color: 'var(--tx-0)', textAlign: 'center' }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 12 }}>页面不存在</h1>
        <p style={{ color: 'var(--tx-3)', fontSize: 14 }}>该版本不提供管理后台。</p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 1080, margin: '0 auto', padding: '40px 20px 80px', color: 'var(--tx-0)' }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 6 }}>邀请码管理</h1>
      <p style={{ color: 'var(--tx-3)', fontSize: 13, marginBottom: 28 }}>
        仅本机使用。令牌文件：<code>data\.admin-token</code>（便携包内位于 <code>app\data\</code>）。
      </p>

      <div style={{ ...card, marginBottom: 20, display: 'flex', gap: 10, alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}>
          <label style={label}>管理令牌</label>
          <input
            style={input}
            type="password"
            value={token}
            placeholder="粘贴 data\.admin-token 的内容"
            onChange={e => setToken(e.target.value.trim())}
          />
        </div>
        <button style={btn} onClick={() => void refresh()} disabled={!token || busy}>连接</button>
      </div>

      {error && (
        <div style={{ ...card, borderColor: 'var(--ji)', color: 'var(--ji)', marginBottom: 20, fontSize: 13 }}>
          {error}
        </div>
      )}

      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 24 }}>
          {[
            ['发码总数', String(summary.codes)],
            ['已作废', String(summary.revoked)],
            ['累计发出点数', String(summary.pointsIssued)],
            ['未消耗点数', String(summary.pointsRemaining)],
          ].map(([k, v]) => (
            <div key={k} style={{ ...card, padding: 16 }}>
              <div style={{ fontSize: 11, color: 'var(--tx-3)', marginBottom: 6 }}>{k}</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--ac)' }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      <section style={{ ...card, marginBottom: 24 }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>生成邀请码</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 14 }}>
          <div>
            <label style={label}>面额</label>
            <select style={input} value={tier} onChange={e => setTier(e.target.value as Tier)}>
              {tierOptions.map(t => (
                <option key={t.key} value={t.key}>
                  {t.label} · {t.points} 点 / ¥{t.price}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={label}>数量（1–500）</label>
            <input style={input} type="number" min={1} max={500} value={count}
              onChange={e => setCount(Number(e.target.value))} />
          </div>
          <div>
            <label style={label}>有效期（天，空=默认）</label>
            <input style={input} type="number" min={1} value={validDays}
              placeholder={TIERS[tier].defaultValidDays === null ? '永久' : `${TIERS[tier].defaultValidDays}`}
              onChange={e => setValidDays(e.target.value)} />
          </div>
          <div>
            <label style={label}>自定义点数（可选）</label>
            <input style={input} type="number" min={1} value={customPoints}
              placeholder={`${TIERS[tier].points}`} onChange={e => setCustomPoints(e.target.value)} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={label}>备注（谁买的，对账用）</label>
            <input style={input} value={note} placeholder="如：小王 微信 11-18"
              onChange={e => setNote(e.target.value)} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 16, alignItems: 'center' }}>
          <button style={btn} onClick={() => void generate()} disabled={busy}>生成</button>
          {lastBatch.length > 1 && (
            <button style={btnGhost} onClick={() => copy(lastBatch.map(c => c.code).join('\n'))}>
              复制本批 {lastBatch.length} 个
            </button>
          )}
        </div>

        {lastBatch.length > 0 && (
          <div style={{ marginTop: 16, padding: 14, background: 'var(--ac-bg)', borderRadius: 'var(--r-sm)' }}>
            <div style={{ fontSize: 12, color: 'var(--tx-3)', marginBottom: 8 }}>本次生成</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {lastBatch.map(c => (
                <button key={c.code} onClick={() => copy(c.code)}
                  style={{ ...btnGhost, fontFamily: 'var(--font-mono)', letterSpacing: '0.06em' }}>
                  {c.code}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section style={{ ...card, marginBottom: 24, overflowX: 'auto' }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>邀请码（{codes.length}）</h2>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
          <button style={{ ...btnGhost, padding: '5px 10px', fontSize: 12 }} onClick={toggleAll} disabled={codes.length === 0}>
            {selected.size === codes.length && codes.length > 0 ? '取消全选' : '全选'}
          </button>
          <button style={{ ...btnGhost, padding: '5px 10px', fontSize: 12 }} onClick={copySelected} disabled={selected.size === 0}>
            复制选中（{selected.size}）
          </button>
          <button
            style={{ ...btnGhost, padding: '5px 10px', fontSize: 12, color: 'var(--ji)' }}
            onClick={() => void deleteSelected()}
            disabled={selected.size === 0}
          >
            删除选中
          </button>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--tx-3)', fontSize: 11 }}>
              <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--bdr)', width: 28 }}>
                <input
                  type="checkbox"
                  checked={codes.length > 0 && selected.size === codes.length}
                  onChange={toggleAll}
                />
              </th>
              {['邀请码', '面额', '点数', '售价', '备注', '状态', '到期', '操作'].map(h => (
                <th key={h} style={{ padding: '8px 10px', borderBottom: '1px solid var(--bdr)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {codes.map(c => {
              const state = c.signed ? '签名码' : c.revoked ? '已作废' : c.redeemedBy ? '已兑换' : '未使用';
              const color = c.signed ? 'var(--tx-3)' : c.revoked ? 'var(--ji)' : c.redeemedBy ? 'var(--lu)' : 'var(--tx-2)';
              return (
                <tr key={c.code}>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)' }}>
                    <input type="checkbox" checked={selected.has(c.code)} onChange={() => toggleOne(c.code)} />
                  </td>
                  <td style={{ padding: '9px 10px', fontFamily: 'var(--font-mono)', borderBottom: '1px solid var(--bdr)' }}>
                    {c.code}
                  </td>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)' }}>
                    {TIERS[c.tier]?.label ?? c.tier}
                  </td>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)' }}>{c.points}</td>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)' }}>¥{c.price}</td>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)', color: 'var(--tx-2)' }}>{c.note || '—'}</td>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)', color }}>{state}</td>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)', color: 'var(--tx-3)', fontSize: 12 }}>
                    {c.expiresAt ? c.expiresAt.slice(0, 10) : '永久'}
                  </td>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button style={{ ...btnGhost, padding: '4px 8px', fontSize: 11 }} onClick={() => copy(c.code)}>复制</button>
                      {!c.signed && !c.revoked && !c.redeemedBy && (
                        <button
                          style={{ ...btnGhost, padding: '4px 8px', fontSize: 11, color: 'var(--ji)' }}
                          onClick={() => void revoke(c.code)}
                        >
                          作废
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {codes.length === 0 && (
              <tr><td colSpan={9} style={{ padding: 20, textAlign: 'center', color: 'var(--tx-3)' }}>还没有邀请码</td></tr>
            )}
          </tbody>
        </table>
      </section>

      <section style={{ ...card, overflowX: 'auto' }}>
        <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>已激活设备（{devices.length}）</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--tx-3)', fontSize: 11 }}>
              {['设备', '剩余点数', '最近活跃'].map(h => (
                <th key={h} style={{ padding: '8px 10px', borderBottom: '1px solid var(--bdr)' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {devices.map(d => {
              const points = d.lots
                .filter(l => l.expiresAt === null || new Date(l.expiresAt).getTime() > Date.now())
                .reduce((n, l) => n + l.points, 0);
              return (
                <tr key={d.deviceId}>
                  <td style={{ padding: '9px 10px', fontFamily: 'var(--font-mono)', fontSize: 12, borderBottom: '1px solid var(--bdr)' }}>
                    {d.deviceId.slice(0, 8)}…
                  </td>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)', fontWeight: 600 }}>{points}</td>
                  <td style={{ padding: '9px 10px', borderBottom: '1px solid var(--bdr)', color: 'var(--tx-3)', fontSize: 12 }}>
                    {d.lastSeenAt.slice(0, 16).replace('T', ' ')}
                  </td>
                </tr>
              );
            })}
            {devices.length === 0 && (
              <tr><td colSpan={3} style={{ padding: 20, textAlign: 'center', color: 'var(--tx-3)' }}>还没有设备激活</td></tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
