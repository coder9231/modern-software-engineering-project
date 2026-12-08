'use client';

import { useState } from 'react';
import { calculateMean, isMeanAnswer, parseSample, randomSample } from '../lib/statistics';
import './math-statistics.css';

const initial = [2, 3, 3, 7, 10, 35];

export default function MathStatistics({ language }: { language: 'zh' | 'en' }) {
  const t = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [values, setValues] = useState(initial);
  const [draft, setDraft] = useState(initial.join(', '));
  const [answer, setAnswer] = useState('');
  const [graded, setGraded] = useState(false);
  const [error, setError] = useState(false);
  const { sum, mean } = calculateMean(values);

  function start(next: number[]) {
    setValues(next);
    setDraft(next.join(', '));
    setAnswer('');
    setGraded(false);
    setError(false);
  }

  return (
    <section className="math-panel math-settings math-statistics">
      <div className="math-panel-title">
        <div>
          <h2>{t('平均数练习', 'Mean practice')}</h2>
          <p>{t('求下面这组数据的平均数。', 'Find the mean of these values.')}</p>
        </div>
      </div>
      <strong id="stats-values">{values.join(' · ')}</strong>
      <details>
        <summary>{t('自定义数据', 'Customize sample')}</summary>
        <form
          className="math-field"
          onSubmit={(event) => {
            event.preventDefault();
            const sample = parseSample(draft);
            if (sample) start(sample);
            else setError(true);
          }}
        >
          <label htmlFor="stats-sample">
            {t(
              '输入 2 至 20 个整数（−999 至 999），用逗号或空格分隔。',
              'Enter 2–20 integers from −999 to 999, separated by commas or spaces.',
            )}
          </label>
          <input
            id="stats-sample"
            value={draft}
            maxLength={140}
            onChange={(event) => {
              setDraft(event.target.value);
              setError(false);
            }}
          />
          <button className="math-btn math-btn-soft">{t('用这组数据出题', 'Use this sample')}</button>
          {error && (
            <p role="alert">
              {t('请检查数据个数、范围和分隔符。', 'Check the number of values, their range and separators.')}
            </p>
          )}
        </form>
      </details>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setGraded(true);
        }}
      >
        <div className="math-field">
          <label htmlFor="stats-mean">{t('平均数', 'Mean')}</label>
          <input
            id="stats-mean"
            aria-describedby="stats-mean-help"
            required
            maxLength={120}
            autoComplete="off"
            value={answer}
            onChange={(event) => {
              setAnswer(event.target.value);
              setGraded(false);
            }}
          />
          <p id="stats-mean-help">{t('可填整数、小数或分数。', 'Use an integer, decimal or fraction.')}</p>
        </div>
        <div className="math-step-actions">
          <button className="math-btn math-btn-primary">{t('批改平均数', 'Check mean')}</button>
          <button type="button" className="math-btn math-btn-soft" onClick={() => start(randomSample())}>
            {t('随机出题', 'New random sample')}
          </button>
        </div>
      </form>
      <div role="status">
        {graded && (
          <>
            <h3>{t('平均数解析', 'Worked mean')}</h3>
            <p>{isMeanAnswer(answer, mean) ? t('回答正确', 'Correct') : t('需要订正', 'Try again')}</p>
            <p>
              {values.map((value) => (value < 0 ? '(' + value + ')' : value)).join(' + ')} = {sum}
            </p>
            <p>
              {sum} ÷ {values.length} = {mean}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
