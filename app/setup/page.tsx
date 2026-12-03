'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ThemeToggle from '@/components/ThemeToggle';

export default function SetupPage() {
  const router = useRouter();
  const [key, setKey] = useState('');
  const [hint, setHint] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/setup', { cache: 'no-store' })
      .then(r => r.json())
      .then((d: { hasKey?: boolean; hint?: string }) => {
        setHasKey(Boolean(d.hasKey));
        setHint(d.hint ?? '');
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    if (saving || !key.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as { error?: string }).error ?? '保存失败');
      router.push('/start');
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <main className="su-wrap">
      <div className="su-glow" aria-hidden />

      <header className="su-top">
        <div className="su-brand">
          <span className="su-brand-mark">紫微</span>
          <span className="su-brand-sub">命盘解读</span>
        </div>
        <ThemeToggle />
      </header>

      <section className="su-hero">
        <p className="su-eyebrow">首次使用</p>
        <h1 className="su-title">填写你的 <span>API 密钥</span></h1>
        <p className="su-sub">
          程序用你自己的密钥生成解读，密钥只保存在这台电脑上，不会上传。
        </p>

        <div className="su-card">
          <label className="su-label">API 密钥</label>
          <input
            className="su-input"
            value={key}
            placeholder={hasKey ? `已设置 ${hint}，重新粘贴可覆盖` : 'sk-...'}
            onChange={e => setKey(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') void save(); }}
          />
          {error && <p className="su-err">{error}</p>}

          <button className="su-btn" onClick={() => void save()} disabled={saving || !key.trim()}>
            {saving ? '正在验证…' : '保存并开始'}
          </button>

          {hasKey && (
            <button className="su-link" onClick={() => router.push('/start')}>
              已经设置过了，直接进入 →
            </button>
          )}

          <p className="su-hint">
            还没有密钥？打开文件夹里的《如何获取API密钥》，按里面的步骤申请，大约 5 分钟。
          </p>
        </div>
      </section>

      <footer className="su-footer">
        <p>命理无实证预测力，所有内容仅供传统文化参考，不构成健康、法律或投资建议。</p>
      </footer>

      <style jsx>{`
        .su-wrap {
          position: relative;
          max-width: 860px;
          margin: 0 auto;
          padding: 32px 20px 96px;
          color: var(--tx-1);
        }
        .su-glow {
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
        .su-top {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 56px;
        }
        .su-brand { display: flex; align-items: baseline; gap: 8px; }
        .su-brand-mark {
          font-size: 20px;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: var(--ac);
        }
        .su-brand-sub { font-size: 12px; letter-spacing: 0.22em; color: var(--tx-3); }

        .su-hero { position: relative; z-index: 1; text-align: center; }
        .su-eyebrow { font-size: 12px; letter-spacing: 0.28em; color: var(--ac); margin-bottom: 18px; }
        .su-title {
          font-size: 36px;
          font-weight: 700;
          line-height: 1.3;
          margin-bottom: 16px;
        }
        .su-title span { color: var(--ac); }
        .su-sub {
          max-width: 520px;
          margin: 0 auto 36px;
          font-size: 14px;
          line-height: 1.9;
          color: var(--tx-2);
        }

        .su-card {
          max-width: 560px;
          margin: 0 auto;
          padding: 30px;
          text-align: left;
          background: var(--bg-card);
          border: 1px solid var(--ac-bdr);
          border-radius: var(--r-lg);
          box-shadow: 0 12px 48px rgba(0,0,0,0.45);
        }
        .su-label {
          display: block;
          font-size: 11px;
          letter-spacing: 0.18em;
          color: var(--tx-3);
          margin-bottom: 10px;
        }
        .su-input {
          width: 100%;
          padding: 13px 16px;
          background: var(--bg-0);
          border: 1px solid var(--bdr-med);
          border-radius: var(--r-sm);
          color: var(--tx-0);
          font-family: var(--font-mono);
          font-size: 14px;
          letter-spacing: 0.04em;
          outline: none;
          transition: border-color 0.2s ease;
        }
        .su-input:focus { border-color: var(--ac-bdr); }
        .su-err { margin-top: 12px; font-size: 13px; color: var(--ji); }

        .su-btn {
          width: 100%;
          margin-top: 18px;
          padding: 13px 24px;
          border: 1px solid var(--ac-bdr);
          border-radius: var(--r-sm);
          background: var(--ac-bg);
          color: var(--ac);
          font-size: 15px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s ease, opacity 0.2s ease;
        }
        .su-btn:hover:not(:disabled) { background: rgba(212,168,67,0.18); }
        .su-btn:disabled { opacity: 0.45; cursor: not-allowed; }

        .su-link {
          display: block;
          width: 100%;
          margin-top: 12px;
          padding: 8px;
          background: none;
          border: none;
          color: var(--tx-3);
          font-size: 13px;
          cursor: pointer;
        }
        .su-link:hover { color: var(--ac); }

        .su-hint { margin-top: 18px; font-size: 12px; line-height: 1.8; color: var(--tx-3); }

        .su-footer {
          position: relative;
          z-index: 1;
          margin-top: 64px;
          padding-top: 24px;
          border-top: 1px solid var(--bdr);
          font-size: 12px;
          line-height: 1.9;
          color: var(--tx-3);
          text-align: center;
        }

        @media (max-width: 760px) {
          .su-title { font-size: 28px; }
          .su-card { padding: 22px; }
        }
      `}</style>
    </main>
  );
}
