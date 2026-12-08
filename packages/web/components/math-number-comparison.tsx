'use client';

import { useState } from 'react';
import {
  compareNumbers,
  comparisonExamples,
  generateComparisons,
  type ComparisonSign,
} from '../lib/number-comparison';
import './math-number-comparison.css';

export default function MathNumberComparison({ language }: { language: 'zh' | 'en' }) {
  const t = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [questions, setQuestions] = useState(comparisonExamples);
  const [answers, setAnswers] = useState<Partial<Record<number, ComparisonSign>>>({});
  const [graded, setGraded] = useState(false);
  const results = graded ? questions.map(compareNumbers) : null;
  const options = [
    { sign: '<', label: t('小于', 'Less than') },
    { sign: '=', label: t('等于', 'Equal to') },
    { sign: '>', label: t('大于', 'Greater than') },
  ] as const;

  return (
    <section className="math-panel math-settings math-number-comparison">
      <div className="math-panel-title">
        <div>
          <h2>{t('比较大小练习', 'Number comparison')}</h2>
          <p>
            {t('为每组数选择一个符号，再提交批改。', 'Choose a sign for each pair, then check your answers.')}
          </p>
        </div>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setGraded(true);
        }}
      >
        <div className="math-comparison-questions">
          {questions.map(([left, right], index) => {
            const result = results?.[index];
            return (
              <fieldset className="math-comparison-question" key={index}>
                <legend>
                  <span className="visually-hidden">
                    {t('第 ' + (index + 1) + ' 题', 'Question ' + (index + 1))} ·{' '}
                  </span>
                  {left} ? {right}
                </legend>
                <div className="math-comparison-options">
                  {options.map(({ sign, label }) => (
                    <label key={sign}>
                      <input
                        className="visually-hidden"
                        type="radio"
                        name={'number-comparison-' + index}
                        value={sign}
                        aria-label={label}
                        required
                        checked={answers[index] === sign}
                        onChange={() => {
                          setAnswers((previous) => ({ ...previous, [index]: sign }));
                          setGraded(false);
                        }}
                      />
                      <span aria-hidden="true">{sign}</span>
                    </label>
                  ))}
                </div>
                {result && (
                  <div className="math-comparison-answer">
                    <strong>
                      {answers[index] === result.sign ? t('正确', 'Correct') : t('需订正', 'Try again')} ·{' '}
                      {left} {result.sign} {right}
                    </strong>
                    {result.denominator !== '1' && (
                      <p>
                        {t('写成同分母分数', 'With a common denominator')} {result.leftNumerator}/
                        {result.denominator} {result.sign} {result.rightNumerator}/{result.denominator}
                      </p>
                    )}
                  </div>
                )}
              </fieldset>
            );
          })}
        </div>
        <div className="math-step-actions">
          <button className="math-btn math-btn-primary">{t('批改比较题', 'Check comparisons')}</button>
          <button
            type="button"
            className="math-btn math-btn-soft"
            onClick={() => {
              setQuestions(generateComparisons());
              setAnswers({});
              setGraded(false);
            }}
          >
            {t('随机出题', 'New random questions')}
          </button>
        </div>
        <p role="status">
          {results &&
            t('答对', 'Correct') +
              ' ' +
              results.filter(({ sign }, index) => answers[index] === sign).length +
              ' / ' +
              questions.length}
        </p>
      </form>
    </section>
  );
}
