'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import BirthForm, { type BirthFormState } from '@/components/BirthForm';
import ChartBoard from '@/components/ChartBoard';
import { generateChart } from '@/lib/ziwei/algorithm';
import { formToBirthInfo } from '@/lib/ziwei/share';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { PRODUCTS, type Balance } from '@/lib/wallet/types';
import { ensureDeviceId, fetchBalance, runPaidStream } from '@/lib/wallet/client';

const BUYOUT = process.env.NEXT_PUBLIC_BUYOUT === '1';

function isFormReady(f: BirthFormState | null): boolean {
  return !!(
    f && f.year && f.month && f.day && f.gender &&
    (f.unknownTime || (f.clockHour !== '' && f.clockMinute !== ''))
  );
}

export default function PaidHemingPage() {
  const [balance, setBalance] = useState<Balance | null>(null);
  const [formA, setFormA] = useState<BirthFormState | null>(null);
  const [formB, setFormB] = useState<BirthFormState | null>(null);
  const [result, setResult] = useState('');
  const [charts, setCharts] = useState<{ a: ZiweiChart; b: ZiweiChart } | null>(null);
  const [chartTab, setChartTab] = useState<'a' | 'b'>('a');
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setBalance(await fetchBalance());
    } catch {
      // 静默
    }
  }, []);

  useEffect(() => {
    ensureDeviceId();
    void refresh();
  }, [refresh]);

  const points = balance?.points ?? 0;
  const cost = PRODUCTS.heming.cost;
  const readyA = isFormReady(formA);
  const readyB = isFormReady(formB);

  const run = async () => {
    if (streaming) return;
    if (!readyA || !readyB) {
      setError('请先填写双方的完整出生信息');
      return;
    }
    if (!BUYOUT && points < cost) {
      setError(`点数不足：合盘需要 ${cost} 点，当前 ${points} 点`);
      return;
    }
    setError('');
    setResult('');
    setThinking(false);
    setStreaming(true);
    try {
      const chartA = generateChart(formToBirthInfo(formA!));
      const chartB = generateChart(formToBirthInfo(formB!));
      setCharts({ a: chartA, b: chartB });
      await runPaidStream(
        '/api/paid/heming',
        { chartA, chartB },
        text => { setThinking(false); setResult(prev => prev + text); },
        () => setThinking(true),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStreaming(false);
      setThinking(false);
      void refresh();
    }
  };

  return (
    <main className="hm-wrap">
      <div className="hm-glow" aria-hidden />

      <header className="hm-top">
        <Link href="/start" className="hm-back">← 返回</Link>
        <div className="hm-top-right">
          <ThemeToggle />
          {!BUYOUT && (
            <div className="hm-chip">
              <span className="hm-chip-num">{points}</span>
              <span className="hm-chip-label">点</span>
            </div>
          )}
        </div>
      </header>

      <section className="hm-hero">
        <p className="hm-eyebrow">双人合盘</p>
        <h1 className="hm-title">缘分合盘</h1>
        <p className="hm-subtitle">
          填好双方生辰，点一次「开始合盘」即可同时起盘并分析，
          从夫妻宫与福德宫双宫联参，看缘分类型与相处方式。
        </p>
      </section>

      <p className="hm-note">合盘需要对方的生辰信息，请确认已征得对方同意。</p>

      {error && <p className="hm-err">{error}</p>}

      <div className="hm-forms">
        <section className="hm-panel">
          <div className="hm-panel-head">
            <h2 className="hm-panel-title">甲方</h2>
            {readyA && <span className="hm-badge">已填写</span>}
          </div>
          <BirthForm hideSubmit onFormSave={setFormA} onSubmit={() => {}} />
        </section>

        <section className="hm-panel">
          <div className="hm-panel-head">
            <h2 className="hm-panel-title">乙方</h2>
            {readyB && <span className="hm-badge">已填写</span>}
          </div>
          <BirthForm hideSubmit onFormSave={setFormB} onSubmit={() => {}} />
        </section>
      </div>

      <div className="hm-action">
        <button className="hm-btn" onClick={() => void run()} disabled={!readyA || !readyB || streaming || (!BUYOUT && points < cost)}>
          {streaming ? '分析中…' : BUYOUT ? '开始合盘' : `开始合盘 · ${cost} 点`}
        </button>
        {(!readyA || !readyB) && !streaming && (
          <p className="hm-wait">两边信息都填齐后，按钮才会亮起。</p>
        )}
        {streaming && !result && (
          <p className="hm-wait">
            {thinking ? '正在推演两张命盘…（约需十几秒）' : '生成中…'}
          </p>
        )}
      </div>

      {result && (
        <section className="hm-panel hm-result">
          <div className="hm-prose">{result}</div>
        </section>
      )}

      {charts && (
        <section className="hm-panel">
          <div className="hm-panel-head">
            <h2 className="hm-panel-title">双方命盘</h2>
            <div style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
              <button
                className={`hm-tab${chartTab === 'a' ? ' is-active' : ''}`}
                onClick={() => setChartTab('a')}
              >
                甲方
              </button>
              <button
                className={`hm-tab${chartTab === 'b' ? ' is-active' : ''}`}
                onClick={() => setChartTab('b')}
              >
                乙方
              </button>
            </div>
          </div>
          <div className="hm-chart">
            <ChartBoard chart={chartTab === 'a' ? charts.a : charts.b} />
          </div>
        </section>
      )}

      <footer className="hm-footer">
        <p>合盘结论仅供传统文化参考，不构成对任何人的定论。</p>
      </footer>

      <style jsx>{`
        .hm-wrap {
          position: relative;
          max-width: 920px;
          margin: 0 auto;
          padding: 32px 20px 96px;
          color: var(--tx-1);
        }
        .hm-glow {
          position: fixed;
          top: -260px;
          left: 50%;
          width: 720px;
          height: 520px;
          transform: translateX(-50%);
          background: radial-gradient(circle, rgba(212,168,67,0.14), transparent 68%);
          pointer-events: none;
          z-index: 0;
        }
        .hm-top {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 44px;
        }
        .hm-back { font-size: 13px; color: var(--tx-3); text-decoration: none; }
        .hm-back:hover { color: var(--ac); }
        .hm-top-right { display: flex; align-items: center; gap: 10px; }
        .hm-chip {
          display: flex;
          align-items: baseline;
          gap: 4px;
          padding: 7px 16px;
          border: 1px solid var(--ac-bdr);
          border-radius: var(--r-pill);
          background: var(--ac-bg);
        }
        .hm-chip-num { font-size: 18px; font-weight: 700; color: var(--ac); }
        .hm-chip-label { font-size: 12px; color: var(--tx-3); }

        .hm-hero { position: relative; z-index: 1; margin-bottom: 22px; }
        .hm-eyebrow { font-size: 12px; letter-spacing: 0.28em; color: var(--ac); margin-bottom: 14px; }
        .hm-title { font-size: 34px; font-weight: 700; margin-bottom: 14px; }
        .hm-subtitle { max-width: 580px; font-size: 14px; line-height: 1.9; color: var(--tx-2); }

        .hm-note {
          position: relative;
          z-index: 1;
          padding: 12px 16px;
          margin-bottom: 26px;
          font-size: 12px;
          color: var(--ac);
          background: var(--ac-bg);
          border: 1px solid var(--ac-bdr);
          border-radius: var(--r-md);
        }
        .hm-err { position: relative; z-index: 1; margin-bottom: 20px; font-size: 13px; color: var(--ji); }

        .hm-forms {
          position: relative;
          z-index: 1;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 16px;
          margin-bottom: 24px;
        }
        .hm-panel {
          padding: 24px;
          background: var(--bg-card);
          border: 1px solid var(--bdr);
          border-radius: var(--r-lg);
        }
        .hm-panel-head {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 16px;
        }
        .hm-panel-title { font-size: 15px; font-weight: 600; }
        .hm-badge {
          font-size: 11px;
          color: var(--lu);
          padding: 2px 8px;
          border: 1px solid rgba(45,122,74,0.4);
          border-radius: var(--r-pill);
        }
        .hm-tab {
          padding: 5px 14px;
          border: 1px solid var(--bdr-med);
          border-radius: var(--r-pill);
          background: transparent;
          color: var(--tx-3);
          font-size: 12px;
          cursor: pointer;
        }
        .hm-tab.is-active {
          border-color: var(--ac-bdr);
          background: var(--ac-bg);
          color: var(--ac);
          font-weight: 600;
        }
        .hm-chart { overflow-x: auto; padding-bottom: 4px; }
        .hm-chart > * { min-width: 680px; }

        .hm-action { position: relative; z-index: 1; margin-bottom: 28px; }
        .hm-btn {
          padding: 13px 28px;
          border: 1px solid var(--ac-bdr);
          border-radius: var(--r-sm);
          background: var(--ac-bg);
          color: var(--ac);
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s ease, opacity 0.2s ease;
        }
        .hm-btn:hover:not(:disabled) { background: rgba(212,168,67,0.18); }
        .hm-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .hm-wait { margin-top: 12px; font-size: 13px; color: var(--tx-3); }

        .hm-result { position: relative; z-index: 1; }
        .hm-prose { font-size: 14px; line-height: 2; white-space: pre-wrap; color: var(--tx-1); }

        .hm-footer {
          position: relative;
          z-index: 1;
          margin-top: 40px;
          padding-top: 24px;
          border-top: 1px solid var(--bdr);
          font-size: 12px;
          line-height: 1.9;
          color: var(--tx-3);
        }

        @media (max-width: 760px) {
          .hm-forms { grid-template-columns: 1fr; }
          .hm-title { font-size: 28px; }
          .hm-btn { width: 100%; }
        }
      `}</style>
    </main>
  );
}
