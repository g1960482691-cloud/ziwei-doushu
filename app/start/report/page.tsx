'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import BirthForm from '@/components/BirthForm';
import ChartBoard from '@/components/ChartBoard';
import { generateChart } from '@/lib/ziwei/algorithm';
import type { BirthInfo, ZiweiChart, Palace } from '@/lib/ziwei/types';
import { PRODUCTS, type Balance } from '@/lib/wallet/types';
import { ensureDeviceId, fetchBalance, runPaidStream } from '@/lib/wallet/client';

const BUYOUT = process.env.NEXT_PUBLIC_BUYOUT === '1';

export default function ReportPage() {
  const [balance, setBalance] = useState<Balance | null>(null);
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [selectedPalace, setSelectedPalace] = useState<Palace | null>(null);
  const [report, setReport] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [thinking, setThinking] = useState(false);

  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const points = balance?.points ?? 0;

  const generateReport = async () => {
    if (!chart || streaming) return;
    if (!BUYOUT && points < PRODUCTS.report.cost) {
      setError(`点数不足：全盘报告需要 ${PRODUCTS.report.cost} 点，当前 ${points} 点`);
      return;
    }
    setError('');
    setReport('');
    setThinking(false);
    setStreaming(true);
    try {
      await runPaidStream(
        '/api/paid/report',
        { chart },
        text => { setThinking(false); setReport(prev => prev + text); },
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

  const ask = async () => {
    if (!chart || !question.trim() || streaming) return;
    if (!BUYOUT && points < PRODUCTS.ask.cost) {
      setError(`点数不足：单次追问需要 ${PRODUCTS.ask.cost} 点，当前 ${points} 点`);
      return;
    }
    const next = [...messages, { role: 'user' as const, content: question.trim() }];
    setMessages([...next, { role: 'assistant', content: '' }]);
    setQuestion('');
    setStreaming(true);
    setError('');
    setThinking(false);
    try {
      await runPaidStream('/api/paid/ask', { chart, messages: next }, text => {
        setThinking(false);
        setMessages(cur => {
          const copy = [...cur];
          const last = copy[copy.length - 1];
          copy[copy.length - 1] = { ...last, content: last.content + text };
          return copy;
        });
      }, () => setThinking(true));
    } catch (e) {
      setError((e as Error).message);
      setMessages(cur => cur.filter((m, i) => !(i === cur.length - 1 && m.role === 'assistant' && !m.content)));
    } finally {
      setStreaming(false);
      setThinking(false);
      void refresh();
    }
  };

  return (
    <main className="rp-wrap">
      <div className="rp-glow" aria-hidden />

      <header className="rp-top">
        <Link href="/start" className="rp-back">← 返回</Link>
        <div className="rp-top-right">
          <ThemeToggle />
          {!BUYOUT && (
            <div className="rp-chip">
              <span className="rp-chip-num">{points}</span>
              <span className="rp-chip-label">点</span>
            </div>
          )}
        </div>
      </header>

      <section className="rp-hero">
        <p className="rp-eyebrow">单人 · 全盘报告</p>
        <h1 className="rp-title">全盘报告</h1>
        <p className="rp-subtitle">
          {BUYOUT
            ? '输入一个人的生辰，AI 依《紫微斗数全书》古法逐宫断事，'
            : '输入一个人的生辰，AI 依倪海厦《天纪》体系逐宫断事，'}
          给出命格、性格、事业财运、感情婚姻、健康与流年七部分。
        </p>
      </section>

      {error && <p className="rp-err">{error}</p>}

      {!chart && (
        <section className="rp-panel">
          <h2 className="rp-panel-title">生辰信息</h2>
          <BirthForm onSubmit={(info: BirthInfo) => setChart(generateChart(info))} />
        </section>
      )}

      {chart && (
        <>
          <section className="rp-panel">
            <div className="rp-panel-head">
              <h2 className="rp-panel-title">命盘</h2>
              <span className="rp-panel-meta">
                {selectedPalace
                  ? `${selectedPalace.name}：${selectedPalace.stars.map(s => s.name).join('、') || '无主星'}`
                  : '点宫位查看星曜'}
              </span>
            </div>
            <div className="rp-chart">
              <ChartBoard chart={chart} onPalaceSelect={setSelectedPalace} />
            </div>
          </section>

          <section className="rp-panel">
            <div className="rp-panel-head">
              <h2 className="rp-panel-title">报告</h2>
              <button
                className="rp-btn"
                onClick={() => void generateReport()}
                disabled={streaming || (!BUYOUT && points < PRODUCTS.report.cost)}
              >
                {streaming
                  ? '生成中…'
                  : BUYOUT
                    ? (report ? '重新生成' : '生成报告')
                    : (report ? `重新生成 · ${PRODUCTS.report.cost} 点` : `生成报告 · ${PRODUCTS.report.cost} 点`)}
              </button>
            </div>
            {report ? (
              <div className="rp-prose">{report}</div>
            ) : (
              <p className="rp-placeholder">
                {streaming
                  ? (thinking ? '正在推演命盘…（约需 20–40 秒，请勿关闭页面）' : '生成中…')
                  : '含命格总纲、性格天赋、事业财运、感情婚姻、健康养生、当前大限与近三年流年、可执行建议七部分，约 3000 字。'}
              </p>
            )}
          </section>

          <section className="rp-panel">
            <div className="rp-panel-head">
              <h2 className="rp-panel-title">继续追问</h2>
              <span className="rp-panel-meta">{BUYOUT ? '不限次数' : `每次 ${PRODUCTS.ask.cost} 点`}</span>
            </div>
            <p className="rp-placeholder rp-hint">
              报告没讲透的地方，可以继续问。问得越具体越好——「今年换工作合适吗」比「我命怎么样」有用得多。
            </p>
            <div className="rp-chat">
              {messages.map((m, i) => (
                <div key={i} className={`rp-msg${m.role === 'user' ? ' is-user' : ''}`}>
                  <span className="rp-msg-role">{m.role === 'user' ? '你' : '解读'}</span>
                  <div className="rp-msg-body">
                    {m.content || (streaming ? '思考和推演中…' : '…')}
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="rp-chat-input">
              <input
                className="rp-input"
                value={question}
                placeholder="想追问盘中哪件事？"
                onChange={e => setQuestion(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void ask(); }}
              />
              <button
                className="rp-btn"
                onClick={() => void ask()}
                disabled={streaming || !question.trim() || (!BUYOUT && points < PRODUCTS.ask.cost)}
              >
                {BUYOUT ? '追问' : `追问 ${PRODUCTS.ask.cost} 点`}
              </button>
            </div>
          </section>
        </>
      )}

      <footer className="rp-footer">
        <p>命理无实证预测力，本页内容仅供传统文化参考，不构成健康、法律或投资建议。</p>
      </footer>

      <style jsx>{`
        .rp-wrap {
          position: relative;
          max-width: 1040px;
          margin: 0 auto;
          padding: 32px 20px 96px;
          color: var(--tx-1);
        }
        .rp-glow {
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
        .rp-top {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 44px;
        }
        .rp-back { font-size: 13px; color: var(--tx-3); text-decoration: none; }
        .rp-back:hover { color: var(--ac); }
        .rp-top-right { display: flex; align-items: center; gap: 10px; }
        .rp-chip {
          display: flex;
          align-items: baseline;
          gap: 4px;
          padding: 7px 16px;
          border: 1px solid var(--ac-bdr);
          border-radius: var(--r-pill);
          background: var(--ac-bg);
        }
        .rp-chip-num { font-size: 18px; font-weight: 700; color: var(--ac); }
        .rp-chip-label { font-size: 12px; color: var(--tx-3); }

        .rp-hero { position: relative; z-index: 1; margin-bottom: 28px; }
        .rp-eyebrow { font-size: 12px; letter-spacing: 0.28em; color: var(--ac); margin-bottom: 14px; }
        .rp-title { font-size: 34px; font-weight: 700; margin-bottom: 14px; }
        .rp-subtitle { max-width: 580px; font-size: 14px; line-height: 1.9; color: var(--tx-2); }

        .rp-err { position: relative; z-index: 1; margin-bottom: 20px; font-size: 13px; color: var(--ji); }

        .rp-panel {
          position: relative;
          z-index: 1;
          padding: 24px;
          margin-bottom: 20px;
          background: var(--bg-card);
          border: 1px solid var(--bdr);
          border-radius: var(--r-lg);
        }
        .rp-panel-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 18px;
        }
        .rp-panel-title { font-size: 15px; font-weight: 600; }
        .rp-panel-meta { font-size: 12px; color: var(--tx-3); }
        .rp-placeholder { font-size: 13px; line-height: 1.9; color: var(--tx-3); }
        .rp-chart { overflow-x: auto; padding-bottom: 4px; }
        .rp-chart > * { min-width: 680px; }
        .rp-hint { margin-bottom: 14px; }
        .rp-prose { font-size: 14px; line-height: 2; white-space: pre-wrap; color: var(--tx-1); }

        .rp-btn {
          padding: 11px 22px;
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
        .rp-btn:hover:not(:disabled) { background: rgba(212,168,67,0.18); }
        .rp-btn:disabled { opacity: 0.4; cursor: not-allowed; }

        .rp-chat { max-height: 420px; overflow-y: auto; margin-bottom: 14px; }
        .rp-msg { margin-bottom: 14px; }
        .rp-msg-role {
          display: block;
          font-size: 11px;
          color: var(--tx-3);
          margin-bottom: 6px;
          letter-spacing: 0.1em;
        }
        .rp-msg-body {
          padding: 13px 15px;
          background: var(--bg-1);
          border: 1px solid var(--bdr);
          border-radius: var(--r-md);
          font-size: 14px;
          line-height: 1.9;
          white-space: pre-wrap;
        }
        .rp-msg.is-user .rp-msg-body { background: var(--ac-bg); border-color: var(--ac-bdr); }

        .rp-chat-input { display: flex; gap: 10px; }
        .rp-input {
          flex: 1;
          padding: 12px 15px;
          background: var(--bg-0);
          border: 1px solid var(--bdr-med);
          border-radius: var(--r-sm);
          color: var(--tx-0);
          font-size: 14px;
          font-family: var(--font);
          outline: none;
        }
        .rp-input:focus { border-color: var(--ac-bdr); }

        .rp-footer {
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
          .rp-title { font-size: 28px; }
          .rp-chat-input { flex-direction: column; }
          .rp-chat-input .rp-btn { width: 100%; }
        }
      `}</style>
    </main>
  );
}
