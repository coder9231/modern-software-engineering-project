'use client';

import { useState } from 'react';
import { gradeStatistics, parseSample, randomSample, summarize } from '../lib/statistics';

const initial = [2, 3, 3, 7, 10, 35];
const empty = { mean: '', median: '', mode: '' };

export default function MathStatistics({ language }: { language: 'zh' | 'en' }) {
  const t = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [values, setValues] = useState(initial);
  const [draft, setDraft] = useState(initial.join(', '));
  const [answers, setAnswers] = useState(empty);
  const [graded, setGraded] = useState(false);
  const [error, setError] = useState(false);
  const stats = summarize(values);
  const grades = gradeStatistics(answers, stats);
  const fields = { mean: t('平均数', 'Mean'), median: t('中位数', 'Median'), mode: t('众数', 'Mode') };
  function start(next: number[]) {
    setValues(next);
    setDraft(next.join(', '));
    setAnswers(empty);
    setGraded(false);
    setError(false);
  }
  return (
    <section className="math-panel math-settings math-statistics">
      <div className="math-panel-title">
        <div>
          <h2>{t('数据统计练习', 'Statistics practice')}</h2>
          <p>
            {t('用同一组数据求平均数、中位数和众数。', 'Find the mean, median and mode of the same sample.')}
          </p>
        </div>
      </div>
      <div className="math-field">
        <span>{t('练习数据', 'Sample values')}</span>
        <strong id="stats-values">{values.join(' · ')}</strong>
      </div>
      <details>
        <summary>{t('自定义数据', 'Customize sample')}</summary>
        <form
          className="math-field"
          onSubmit={(e) => {
            e.preventDefault();
            const next = parseSample(draft);
            if (next) start(next);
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
            onChange={(e) => {
              setDraft(e.target.value);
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
      <p>
        {t(
          '可填整数、小数或分数。多个众数用逗号分隔；每个数仅出现一次时填“无众数”。',
          'Use integers, decimals or fractions. Separate tied modes with commas. Enter “none” if every value occurs once.',
        )}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setGraded(true);
        }}
      >
        <div className="stats-fields">
          {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
            <div className="math-field" key={key}>
              <label htmlFor={`stats-${key}`}>{fields[key]}</label>
              <input
                id={`stats-${key}`}
                required
                maxLength={120}
                autoComplete="off"
                value={answers[key]}
                onChange={(e) => {
                  setAnswers({ ...answers, [key]: e.target.value });
                  setGraded(false);
                }}
              />
            </div>
          ))}
        </div>
        <div className="math-step-actions">
          <button className="math-btn math-btn-primary">{t('批改统计答案', 'Check answers')}</button>
          <button type="button" className="math-btn math-btn-soft" onClick={() => start(randomSample())}>
            {t('随机出题', 'New random sample')}
          </button>
        </div>
      </form>
      {graded && (
        <div role="status">
          <h3>
            {t('统计解析', 'Worked solution')} · {Object.values(grades).filter(Boolean).length} / 3
          </h3>
          <ol>
            {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
              <li key={key}>
                <strong>
                  {fields[key]} · {grades[key] ? t('正确', 'Correct') : t('需订正', 'Try again')}
                </strong>
                {key === 'mean' && (
                  <p>
                    {values.join(' + ')} = {stats.sum}。 {stats.sum} ÷ {values.length} = {stats.mean}
                  </p>
                )}
                {key === 'median' && (
                  <p>
                    {t('排序后', 'Sorted')} {stats.sorted.join(', ')}。{' '}
                    {stats.center.length === 1
                      ? t('正中间的数是', 'Middle value')
                      : `(${stats.center.join(' + ')}) ÷ 2 =`}{' '}
                    {stats.median}
                  </p>
                )}
                {key === 'mode' && (
                  <p>
                    {t('出现次数', 'Frequencies')}{' '}
                    {Array.from(stats.frequencies, ([v, n]) => t(`${v} 出现 ${n} 次`, `${v} (${n}×)`)).join(
                      '，',
                    )}
                    。 {fields.mode} = {stats.modes.join(', ') || t('无众数', 'none')}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
