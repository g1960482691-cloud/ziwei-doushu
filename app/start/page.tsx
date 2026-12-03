'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ThemeToggle from '@/components/ThemeToggle';
import { PRODUCTS, TIERS, type Balance } from '@/lib/wallet/types';
import { ensureDeviceId, fetchBalance, redeemCode } from '@/lib/wallet/client';

const ENTRIES = [
  {
    key: 'report',
    n: '壹',
    title: '全盘报告',
    desc: '一个人的生辰，七段完整解读：命格、性格、事业财运、感情婚姻、健康、大限流年与建议。',
    cost: PRODUCTS.report.cost,
    unit: '单人',
    href: '/start/report',
    action: '填写生辰 →',
  },
  {
    key: 'heming',
    n: '贰',
    title: '缘分合盘',
    desc: '两个人的生辰，看彼此缘分类型、相处模式与需要留意的地方。',
    cost: PRODUCTS.heming.cost,
    unit: '双人',
    href: '/start/heming',
    action: '填写双方生辰 →',
  },
];

const TIER_LIST = [TIERS.trial, TIERS.duo, TIERS.premium];

const BUYOUT = process.env.NEXT_PUBLIC_BUYOUT === '1';

export default function StartPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [balance, setBalance] = useState<Balance | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    try {
      setBalance(await fetchBalance());
    } catch {
      // 未初始化设备时静默
    }
  }, []);

  useEffect(() => {
    ensureDeviceId();
    void refresh().finally(() => setReady(true));
  }, [refresh]);

  const points = balance?.points ?? 0;

  const submitCode = async () => {
    setError('');
    setNotice('');
    try {
      const res = await redeemCode(code);
      setBalance(res.balance);
      setCode('');
      setNotice(res.credited > 0 ? `已到账 ${res.credited} 点` : '该邀请码已在本设备使用');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!ready) {
    return (
      <main className="sj-wrap" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', color: 'var(--tx-3)' }}>
        载入中…
      </main>
    );
  }

  return (
    <main className="sj-wrap">
      <div className="sj-glow" aria-hidden />

      <header className="sj-top">
        <div className="sj-brand">
          <span className="sj-brand-mark">紫微</span>
          <span className="sj-brand-sub">命盘解读</span>
        </div>
        <div className="sj-top-right">
          <ThemeToggle />
          {!BUYOUT && (
            <div className="sj-balance-chip">
              <span className="sj-balance-num">{points}</span>
              <span className="sj-balance-label">点</span>
            </div>
          )}
        </div>
      </header>

      <section className="sj-hero">
        <p className="sj-eyebrow">邀请制 · 传统文化参考</p>
        <h1 className="sj-title">
          一张命盘，<span className="sj-title-accent">七段解读</span>
        </h1>
        <p className="sj-subtitle">
          {BUYOUT
            ? '输入生辰即刻起盘，AI 依《紫微斗数全书》古法逐宫断事。单人全盘或双人合盘，不限次数。'
            : '输入生辰即刻起盘，AI 依倪海厦《天纪》体系逐宫断事。单人全盘或双人合盘，一个邀请码即可开始。'}
        </p>

        {!BUYOUT && (
          <div className="sj-code-card">
            <label className="sj-label">邀请码</label>
            <div className="sj-code-row">
              <input
                className="sj-code-input"
                value={code}
                placeholder="ZW-XXXX-XXXX"
                onChange={e => setCode(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void submitCode(); }}
              />
              <button className="sj-btn-primary" onClick={() => void submitCode()} disabled={!code.trim()}>
                兑换
              </button>
            </div>
            {notice && <p className="sj-ok">{notice}</p>}
            {error && <p className="sj-err">{error}</p>}
            <p className="sj-hint">
              没有邀请码？向服务提供者购买后，用微信发来的码兑换即可。点数会累加到本设备。
            </p>
          </div>
        )}
      </section>

      <section className="sj-section">
        <h2 className="sj-h2">选择解读方式</h2>
        <div className="sj-entry-grid">
          {ENTRIES.map(e => (
            <article
              key={e.key}
              className="sj-entry"
              role="button"
              tabIndex={0}
              onClick={() => router.push(e.href)}
              onKeyDown={ev => { if (ev.key === 'Enter' || ev.key === ' ') router.push(e.href); }}
            >
              <div className="sj-entry-top">
                <span className="sj-entry-n">{e.n}</span>
                <span className="sj-entry-unit">{e.unit}</span>
              </div>
              <h3 className="sj-entry-title">{e.title}</h3>
              <p className="sj-entry-desc">{e.desc}</p>
              <div className="sj-entry-foot">
                {BUYOUT
                  ? <div className="sj-entry-cost">不限次数</div>
                  : <div className="sj-entry-cost"><span>{e.cost}</span> 点</div>}
                <span className="sj-entry-go">{e.action}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="sj-section">
        <h2 className="sj-h2">怎么用</h2>
        <div className="sj-steps">
          <div className="sj-step">
            <span className="sj-step-n">01</span>
            <div>
              <p className="sj-step-t">{BUYOUT ? '设置密钥' : '输入邀请码'}</p>
              <p className="sj-step-d">{BUYOUT ? '首次打开时粘贴自己的 API 密钥。' : '点数到账后，本设备不用再输。'}</p>
            </div>
          </div>
          <div className="sj-step">
            <span className="sj-step-n">02</span>
            <div>
              <p className="sj-step-t">填写生辰</p>
              <p className="sj-step-d">单人报告填一个人，合盘填两个人。</p>
            </div>
          </div>
          <div className="sj-step">
            <span className="sj-step-n">03</span>
            <div>
              <p className="sj-step-t">得到结果</p>
              <p className="sj-step-d">报告约 3000 字，可直接在下方继续追问。</p>
            </div>
          </div>
        </div>
      </section>

      {!BUYOUT && (
        <section className="sj-section">
          <h2 className="sj-h2">邀请码档位</h2>
          <div className="sj-tier-grid">
            {TIER_LIST.map(t => (
              <article key={t.key} className={`sj-tier${t.key === 'premium' ? ' is-featured' : ''}`}>
                <p className="sj-tier-name">{t.label}</p>
                <p className="sj-tier-price">¥{t.price}</p>
                <p className="sj-tier-points">{t.points} 点</p>
                <p className="sj-tier-note">{t.note}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      <footer className="sj-footer">
        <p>命理无实证预测力，本页内容仅供传统文化参考，不构成健康、法律或投资建议。</p>
        <p>{BUYOUT ? '如需售后，请联系为你提供本软件的服务者。' : '如需售后，请联系为你提供邀请码的服务者。'}</p>
      </footer>

      <style jsx>{`
        .sj-wrap {
          position: relative;
          max-width: 940px;
          margin: 0 auto;
          padding: 32px 20px 96px;
          color: var(--tx-1);
        }
        .sj-glow {
          position: fixed;
          top: -260px;
          left: 50%;
          width: 720px;
          height: 520px;
          transform: translateX(-50%);
          background: radial-gradient(circle, rgba(212,168,67,0.16), transparent 68%);
          pointer-events: none;
          z-index: 0;
        }
        .sj-top {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 56px;
        }
        .sj-brand { display: flex; align-items: baseline; gap: 8px; }
        .sj-brand-mark {
          font-size: 20px;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: var(--ac);
        }
        .sj-brand-sub { font-size: 12px; letter-spacing: 0.22em; color: var(--tx-3); }
        .sj-top-right { display: flex; align-items: center; gap: 10px; }
        .sj-balance-chip {
          display: flex;
          align-items: baseline;
          gap: 4px;
          padding: 7px 16px;
          border: 1px solid var(--ac-bdr);
          border-radius: var(--r-pill);
          background: var(--ac-bg);
        }
        .sj-balance-num { font-size: 18px; font-weight: 700; color: var(--ac); }
        .sj-balance-label { font-size: 12px; color: var(--tx-3); }

        .sj-hero { position: relative; z-index: 1; text-align: center; margin-bottom: 72px; }
        .sj-eyebrow { font-size: 12px; letter-spacing: 0.28em; color: var(--ac); margin-bottom: 18px; }
        .sj-title {
          font-size: 40px;
          font-weight: 700;
          letter-spacing: 0.02em;
          line-height: 1.25;
          margin-bottom: 18px;
        }
        .sj-title-accent { color: var(--ac); }
        .sj-subtitle {
          max-width: 560px;
          margin: 0 auto 36px;
          font-size: 14px;
          line-height: 1.9;
          color: var(--tx-2);
        }
        .sj-code-card {
          max-width: 520px;
          margin: 0 auto;
          padding: 26px;
          text-align: left;
          background: var(--bg-card);
          border: 1px solid var(--ac-bdr);
          border-radius: var(--r-lg);
          box-shadow: 0 12px 48px rgba(0,0,0,0.45);
        }
        .sj-label {
          display: block;
          font-size: 11px;
          letter-spacing: 0.18em;
          color: var(--tx-3);
          margin-bottom: 10px;
        }
        .sj-code-row { display: flex; gap: 10px; }
        .sj-code-input {
          flex: 1;
          padding: 13px 16px;
          background: var(--bg-0);
          border: 1px solid var(--bdr-med);
          border-radius: var(--r-sm);
          color: var(--tx-0);
          font-family: var(--font-mono);
          font-size: 15px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          outline: none;
          transition: border-color 0.2s ease;
        }
        .sj-code-input:focus { border-color: var(--ac-bdr); }
        .sj-hint { margin-top: 14px; font-size: 12px; color: var(--tx-3); line-height: 1.7; }
        .sj-ok { margin-top: 12px; font-size: 13px; color: var(--lu); }
        .sj-err { margin-top: 12px; font-size: 13px; color: var(--ji); }

        .sj-btn-primary {
          padding: 13px 24px;
          border: 1px solid var(--ac-bdr);
          border-radius: var(--r-sm);
          background: var(--ac-bg);
          color: var(--ac);
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.2s ease, opacity 0.2s ease;
        }
        .sj-btn-primary:hover:not(:disabled) { background: rgba(212,168,67,0.18); }
        .sj-btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

        .sj-section { position: relative; z-index: 1; margin-bottom: 64px; }
        .sj-h2 {
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.2em;
          color: var(--tx-3);
          margin-bottom: 22px;
        }

        .sj-entry-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
        .sj-entry {
          padding: 28px;
          background: var(--bg-card);
          border: 1px solid var(--bdr);
          border-radius: var(--r-lg);
          cursor: pointer;
          transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease;
        }
        .sj-entry:hover {
          border-color: var(--ac-bdr);
          background: var(--bg-1);
          transform: translateY(-2px);
        }
        .sj-entry:focus-visible { outline: none; border-color: var(--ac); }
        .sj-entry-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 16px;
        }
        .sj-entry-n { font-size: 12px; color: var(--ac); letter-spacing: 0.1em; }
        .sj-entry-unit {
          font-size: 11px;
          color: var(--tx-3);
          padding: 2px 9px;
          border: 1px solid var(--bdr-med);
          border-radius: var(--r-pill);
        }
        .sj-entry-title { font-size: 22px; font-weight: 700; margin-bottom: 12px; }
        .sj-entry-desc { font-size: 13px; line-height: 1.9; color: var(--tx-2); min-height: 76px; }
        .sj-entry-foot {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 10px;
          margin-top: 18px;
          padding-top: 16px;
          border-top: 1px solid var(--bdr);
        }
        .sj-entry-cost { font-size: 12px; color: var(--tx-3); }
        .sj-entry-cost span { font-size: 22px; font-weight: 700; color: var(--ac); margin-right: 3px; }
        .sj-entry-go {
          font-size: 12px;
          color: var(--ac);
          white-space: nowrap;
          transition: transform 0.2s ease;
        }
        .sj-entry:hover .sj-entry-go { transform: translateX(3px); }

        .sj-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .sj-step { display: flex; gap: 14px; }
        .sj-step-n {
          font-size: 12px;
          font-family: var(--font-mono);
          color: var(--ac);
          padding-top: 2px;
        }
        .sj-step-t { font-size: 14px; font-weight: 600; margin-bottom: 6px; }
        .sj-step-d { font-size: 12px; line-height: 1.8; color: var(--tx-3); }

        .sj-tier-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .sj-tier {
          padding: 22px;
          background: var(--bg-card);
          border: 1px solid var(--bdr);
          border-radius: var(--r-md);
          text-align: center;
        }
        .sj-tier.is-featured {
          border-color: var(--ac-bdr);
          background: linear-gradient(180deg, var(--ac-bg), transparent 62%), var(--bg-card);
        }
        .sj-tier-name { font-size: 13px; color: var(--tx-2); margin-bottom: 10px; }
        .sj-tier-price { font-size: 30px; font-weight: 700; color: var(--ac); }
        .sj-tier-points { font-size: 13px; color: var(--tx-1); margin-top: 6px; }
        .sj-tier-note { font-size: 11px; color: var(--tx-3); margin-top: 10px; line-height: 1.7; }

        .sj-footer {
          position: relative;
          z-index: 1;
          padding-top: 28px;
          border-top: 1px solid var(--bdr);
          font-size: 12px;
          line-height: 2;
          color: var(--tx-3);
        }

        @media (max-width: 760px) {
          .sj-title { font-size: 30px; }
          .sj-entry-grid, .sj-steps, .sj-tier-grid { grid-template-columns: 1fr; }
          .sj-code-row { flex-direction: column; }
          .sj-code-row .sj-btn-primary { width: 100%; }
          .sj-top { margin-bottom: 40px; }
          .sj-hero { margin-bottom: 56px; }
        }
      `}</style>
    </main>
  );
}
