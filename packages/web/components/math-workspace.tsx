'use client';

import { createRouteDraft } from '../lib/use-route-draft';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChartColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Download,
  Eraser,
  History,
  Languages,
  Lightbulb,
  ListChecks,
  LoaderCircle,
  Play,
  Printer,
  RotateCcw,
  Scale,
  Settings2,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import MathNumberComparison from './math-number-comparison';
import MathStatistics from './math-statistics';
import MathOCRPanel from './math-ocr-panel';
import MathStepExplanation from './math-step-explanation';
import type { CalculationExplanation } from '@se-lab/core/math';
import { readWorksheetStream } from '../lib/math-stream-client';
import {
  CHALLENGE_STORAGE_KEY,
  MAX_MISTAKES,
  MISTAKE_STORAGE_KEY,
  TEACHING_PRESETS,
  challengeLimit,
  decodeChallenges,
  decodeMistakes,
  encodeChallenges,
  encodeMistakes,
  filterMistakes,
  presetOptions,
  recordChallenge,
  recordWorksheetResults,
  type ChallengeRecord,
  type Mistake,
} from '@se-lab/core/learning';
import { gradeWorksheet } from '@se-lab/core/math';
import './math-workspace.css';
import styles from './math-practice.module.css';

type Language = 'zh' | 'en';
type Options = {
  count: number;
  min: number;
  max: number;
  operators: string[];
  operatorCount: number;
  parentheses: boolean;
  allowNegative: boolean;
  fractions: boolean;
  divisionMode: 'exact' | 'fraction' | 'remainder';
  resultMin: number;
  resultMax: number;
  denominatorMax: number;
  seed?: string;
};
type Question = {
  id: string;
  expression: string;
  answer: string;
  kind: 'normal' | 'remainder';
  canonical: string;
};
type Worksheet = { seed: string; options: Options; questions: Question[] };
type Grade = {
  total: number;
  answered: number;
  correct: number;
  accuracy: number;
  results: {
    id: string;
    expression: string;
    submitted: string;
    expected: string;
    correct: boolean;
    message?: string;
  }[];
};
type Config = {
  defaults: Options;
  limits: { maxQuestions: number };
  rules: string[];
  ocr: { configured: boolean; provider: string };
};
type Attempt = {
  id: string;
  date: string;
  count: number;
  correct: number;
  accuracy: number;
  elapsed: number;
  seed: string;
  options: Options;
};
type Section = 'practice' | 'history' | 'mistakes' | '24' | 'ocr' | 'statistics' | 'comparison';
type Evaluation = CalculationExplanation;
const initialOptions: Options = {
  count: 20,
  min: 0,
  max: 100,
  operators: ['+', '-'],
  operatorCount: 2,
  parentheses: false,
  allowNegative: false,
  fractions: false,
  divisionMode: 'exact',
  resultMin: 0,
  resultMax: 100,
  denominatorMax: 12,
};
const historyKey = 'se-lab-math-history-v1';
const pageSize = 12;
const timeText = (milliseconds: number) => {
  const seconds = Math.floor(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};
const displayExpression = (expression: string) => expression.replace(/\*/g, '×').replace(/\//g, '÷');
// These values are read only by event handlers and timer callbacks, never during render.
const eventTimestamp = () => Date.now();
const newAttemptId = () => crypto.randomUUID();
function localizedMessage(message: string, language: Language) {
  if (language === 'zh') return message;
  const translations: Record<string, string> = {
    '除数不能为零。': 'Division by zero is not allowed.',
    '不支持的运算符。': 'This operator is not supported.',
    '算式须为 1–256 个字符。': 'The expression must contain 1–256 characters.',
    '算式仅支持数字、四则运算符及括号。': 'Use numbers, arithmetic operators, and parentheses only.',
    '单个数字最多包含 9 位数字。': 'Each number may contain at most 9 digits.',
    '算式最多包含 64 个记号。': 'An expression may contain at most 64 tokens.',
    '请输入算式。': 'Enter an expression.',
    '数字之间缺少运算符。': 'An operator is missing between numbers.',
    '括号前缺少运算符。': 'An operator is missing before a parenthesis.',
    '括号内缺少操作数。': 'An operand is missing inside parentheses.',
    '左右括号不匹配。': 'The parentheses do not match.',
    '运算符前缺少操作数。': 'An operand is missing before an operator.',
    '算式最多包含 12 个二元运算符。': 'An expression may contain at most 12 binary operators.',
    '算式末尾缺少操作数。': 'An operand is missing at the end.',
    '缺少操作数。': 'An operand is missing.',
    '算式不完整。': 'The expression is incomplete.',
    '不允许出现负数。': 'Negative values are disabled.',
    '不允许负数中间结果。': 'Negative intermediate results are disabled.',
    '当前配置要求除法整除。': 'The current rules require exact integer division.',
    '最小值不能大于最大值。': 'The minimum cannot exceed the maximum.',
    '请选择不重复的四则运算符。': 'Select at least one distinct arithmetic operator.',
    '关闭负数时，操作数不能为负。': 'Enable negatives before choosing negative operands.',
    '随机种子须为 1–64 个可见字符。': 'A seed must contain 1–64 visible characters.',
    '余数模式仅支持非负整数的单次除法，请仅选除号、1 个运算符，并关闭分数和负数。':
      'Remainder mode requires non-negative integers, one division operator, and no fractions or negatives.',
    未作答: 'Not answered',
    答案格式无效: 'Invalid answer format',
    '余数答案请填写“商 R 余数”，例如 2 R 1。': 'Use quotient R remainder, for example 2 R 1.',
    '请将给定的 4 个整数各用一次，仅使用四则运算和括号。':
      'Use each of the four numbers exactly once, with arithmetic operators and parentheses only.',
    '正确！结果为 24。': 'Correct! The result is 24.',
    '数学服务暂时不可用，请稍后重试。': 'The arithmetic service is temporarily unavailable. Please retry.',
  };
  if (translations[message]) return translations[message];
  const insufficient = /^(?:当前条件仅找到|在尝试上限内找到) (\d+) 道不重复的题目/.exec(message);
  if (insufficient)
    return `Only ${insufficient[1]} unique questions were found within the attempt limit. Widen the operand or answer range, add operators, or request fewer questions.`;
  const currentResult = /^当前结果为 (.+)，请继续尝试。$/.exec(message);
  if (currentResult) return `The result is ${currentResult[1]}. Try again.`;
  const range = /^(.+)须为 (.+) 之间的整数。$/.exec(message);
  if (range) {
    const fields: Record<string, string> = {
      题目数量: 'Question count',
      最小操作数: 'Minimum operand',
      最大操作数: 'Maximum operand',
      运算符数量: 'Operation count',
      最小答案: 'Minimum answer',
      最大答案: 'Maximum answer',
      最大分母: 'Maximum denominator',
    };
    return `${fields[range[1]] || 'This value'} must be an integer in ${range[2]}.`;
  }
  return message;
}

function downloadJson(filename: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function api<T>(url: string, body: unknown, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const data = (await response.json()) as T & { error?: string | { message?: string } };
  if (!response.ok)
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : data?.error?.message || `Request failed (${response.status})`,
    );
  return data as T;
}

function PracticeQuestion({
  question,
  number,
  answer,
  result,
  busy,
  showAnswers,
  onAnswer,
  explain,
  language,
}: {
  question: Question;
  number: number;
  answer: string;
  result?: Grade['results'][number];
  busy: boolean;
  showAnswers: boolean;
  onAnswer: (value: string) => void;
  explain: (expression: string, kind: 'normal' | 'remainder') => void;
  language: Language;
}) {
  const t = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const [checked, setChecked] = useState<Grade['results'][number] | null>(null);
  const feedback = result ?? (checked?.submitted === answer.trim() ? checked : null);
  return (
    <div
      className={`math-question ${feedback ? (feedback.correct ? 'is-correct' : 'is-wrong') : ''}`}
      data-feedback={feedback ? (feedback.correct ? 'correct' : 'review') : undefined}
    >
      <div className="math-question-top">
        <span>{String(number).padStart(2, '0')}</span>
        <span aria-live="polite" id={`feedback-${question.id}`}>
          {feedback && (
            <span className="math-result-tag">
              {feedback.correct ? <Check size={13} /> : <X size={13} />}
              {feedback.correct
                ? t('正确', 'Correct')
                : answer.trim()
                  ? t('待订正', 'Review')
                  : t('未作答', 'Not answered')}
            </span>
          )}
        </span>
      </div>
      <label htmlFor={`answer-${question.id}`} className="math-expression">
        {displayExpression(question.expression)} <span>=</span>
      </label>
      <input
        id={`answer-${question.id}`}
        aria-label={t(`第 ${number} 题答案`, `Answer ${number}`)}
        autoComplete="off"
        spellCheck={false}
        value={answer}
        maxLength={100}
        disabled={busy || !!result}
        aria-describedby={'feedback-' + question.id}
        onBlur={(event) => {
          const submitted = event.currentTarget.value.trim();
          if (submitted && !result)
            setChecked(gradeWorksheet({ questions: [question], answers: [submitted] }).results[0]);
        }}
        onChange={(event) => {
          setChecked(null);
          onAnswer(event.currentTarget.value);
        }}
        placeholder={question.kind === 'remainder' ? '3 r 1' : t('输入答案', 'Your answer')}
      />
      <div className="math-question-bottom">
        {showAnswers || (result && !result.correct) ? (
          <span>
            {t('答案', 'Answer')}: <b>{result?.expected ?? question.answer}</b>
          </span>
        ) : (
          <span>{question.kind === 'remainder' ? t('求商与余数', 'Quotient & remainder') : ''}</span>
        )}
        <button
          onClick={() => explain(question.expression, question.kind)}
          disabled={!!busy}
          title={t('查看提示与分步计算', 'View hints and calculation steps')}
        >
          {t('解析', 'Explain')}
          <ChevronRight size={12} />
        </button>
      </div>
      {result?.message && !result.correct && (
        <p className="math-answer-note">{localizedMessage(result.message, language)}</p>
      )}
    </div>
  );
}

const useMathDraft = createRouteDraft({
  language: 'zh' as Language,
  section: 'practice' as Section,
  options: { ...initialOptions } as Options,
  worksheet: null as Worksheet | null,
  answers: {} as Record<string, string>,
  grade: null as Grade | null,
  startedAt: null as number | null,
  elapsed: 0,
  page: 1,
  onlyWrong: false,
  showAnswers: false,
  mistakeOperator: 'all',
  mistakeDifficulty: 'all',
  mistakeStatus: 'pending',
  mistakePage: 1,
  selectedMistakes: new Set() as Set<string>,
  selectedPreset: '',
  printAnswers: false,
  printColumns: 3,
  printGap: 22,
  paperTitle: '',
  paperClass: '',
  paperFooter: '',
  cards: [] as number[],
  cardSeed: '',
  cardExpression: '',
  cardResult: null as {
    correct: boolean;
    answer: string;
    message: string;
    rpn?: string[];
  } | null,
  hint: '',
  challengeLevel: 1,
  cardStartedAt: null as number | null,
  cardElapsed: 0,
  cardRoundDone: false,
  cardAssisted: false,
});

let optionsCustomized = false;

export default function MathWorkspace() {
  const [language, setLanguage] = useMathDraft('language');
  const [section, setSection] = useMathDraft('section');
  const [options, setOptions] = useMathDraft('options');
  const [config, setConfig] = useState<Config | null>(null);
  const [configError, setConfigError] = useState(false);
  const [configRetry, setConfigRetry] = useState(0);
  const [worksheet, setWorksheet] = useMathDraft('worksheet');
  const [answers, setAnswers] = useMathDraft('answers');
  const [grade, setGrade] = useMathDraft('grade');
  const [startedAt, setStartedAt] = useMathDraft('startedAt');
  const [elapsed, setElapsed] = useMathDraft('elapsed');
  const [page, setPage] = useMathDraft('page');
  const [onlyWrong, setOnlyWrong] = useMathDraft('onlyWrong');
  const [showAnswers, setShowAnswers] = useMathDraft('showAnswers');
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [busy, setBusy] = useState('');
  const [generationProgress, setGenerationProgress] = useState<{
    generated: number;
    requested: number;
    preview: Question[];
  } | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ zh: string; en: string } | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [mistakeOperator, setMistakeOperator] = useMathDraft('mistakeOperator');
  const [mistakeDifficulty, setMistakeDifficulty] = useMathDraft('mistakeDifficulty');
  const [mistakeStatus, setMistakeStatus] = useMathDraft('mistakeStatus');
  const [mistakePage, setMistakePage] = useMathDraft('mistakePage');
  const [selectedMistakes, setSelectedMistakes] = useMathDraft('selectedMistakes');
  const [selectedPreset, setSelectedPreset] = useMathDraft('selectedPreset');
  const [storageWarning, setStorageWarning] = useState(false);
  const [printAnswers, setPrintAnswers] = useMathDraft('printAnswers');
  const [printColumns, setPrintColumns] = useMathDraft('printColumns');
  const [printGap, setPrintGap] = useMathDraft('printGap');
  const [printing, setPrinting] = useState(false);
  const [printMode, setPrintMode] = useState<'questions' | 'answers'>('questions');
  const [paperTitle, setPaperTitle] = useMathDraft('paperTitle');
  const [paperClass, setPaperClass] = useMathDraft('paperClass');
  const [paperFooter, setPaperFooter] = useMathDraft('paperFooter');
  const [cards, setCards] = useMathDraft('cards');
  const [cardSeed, setCardSeed] = useMathDraft('cardSeed');
  const [cardExpression, setCardExpression] = useMathDraft('cardExpression');
  const [cardResult, setCardResult] = useMathDraft('cardResult');
  const [hint, setHint] = useMathDraft('hint');
  const [challengeLevel, setChallengeLevel] = useMathDraft('challengeLevel');
  const [cardStartedAt, setCardStartedAt] = useMathDraft('cardStartedAt');
  const [cardElapsed, setCardElapsed] = useMathDraft('cardElapsed');
  const [cardRoundDone, setCardRoundDone] = useMathDraft('cardRoundDone');
  const [cardAssisted, setCardAssisted] = useMathDraft('cardAssisted');
  const [challengeRecords, setChallengeRecords] = useState<ChallengeRecord[]>([]);
  const printTimerRef = useRef<number | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const modalCloseRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const explanationTriggerRef = useRef<HTMLElement | null>(null);
  const t = (zh: string, en: string) => (language === 'zh' ? zh : en);
  const remainder = options.divisionMode === 'remainder';
  const maximum = config?.limits.maxQuestions || 10000;
  const cardLimit = challengeLimit(challengeLevel);
  const cardExpired = cardStartedAt !== null && cardElapsed >= cardLimit;

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/math/config', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('config');
        const data = (await response.json()) as Config;
        setConfig(data);
        setConfigError(false);
        if (!optionsCustomized) setOptions({ ...initialOptions, ...data.defaults });
      })
      .catch((failure) => {
        if (failure.name !== 'AbortError') setConfigError(true);
      });
    return () => controller.abort();
  }, [configRetry, setOptions]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const data = JSON.parse(localStorage.getItem(historyKey) || '[]');
        if (Array.isArray(data))
          setAttempts(
            data
              .filter(
                (item) =>
                  item &&
                  typeof item.id === 'string' &&
                  typeof item.seed === 'string' &&
                  typeof item.date === 'string' &&
                  Number.isFinite(item.count) &&
                  Number.isFinite(item.correct) &&
                  Number.isFinite(item.accuracy) &&
                  Number.isFinite(item.elapsed) &&
                  item.options &&
                  typeof item.options === 'object',
              )
              .slice(0, 50),
          );
      } catch {
        /* History is optional; restricted browser storage must not block practice. */
      }
      try {
        const book = decodeMistakes(localStorage.getItem(MISTAKE_STORAGE_KEY));
        const leaderboard = decodeChallenges(localStorage.getItem(CHALLENGE_STORAGE_KEY));
        setMistakes(book.items);
        setChallengeRecords(leaderboard.items);
        if (book.recovered || leaderboard.recovered) setStorageWarning(true);
      } catch {
        setStorageWarning(true);
      }
    });
    const finishPrint = () => {
      setPrinting(false);
      document.body.classList.remove('math-print-mode');
    };
    window.addEventListener('afterprint', finishPrint);
    return () => {
      cancelAnimationFrame(frame);
      requestRef.current?.abort();
      if (printTimerRef.current !== null) window.clearTimeout(printTimerRef.current);
      window.removeEventListener('afterprint', finishPrint);
      document.body.classList.remove('math-print-mode');
    };
  }, []);

  useEffect(() => {
    if (!startedAt || grade) return;
    const interval = window.setInterval(() => setElapsed(Date.now() - startedAt), 1000);
    return () => window.clearInterval(interval);
  }, [startedAt, grade, setElapsed]);

  useEffect(() => {
    if (cardStartedAt === null || cardRoundDone) return;
    const interval = window.setInterval(() => {
      const duration = Date.now() - cardStartedAt;
      setCardElapsed(Math.min(duration, cardLimit));
      if (duration >= cardLimit) setCardRoundDone(true);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [cardStartedAt, cardRoundDone, cardLimit, setCardElapsed, setCardRoundDone]);

  useEffect(() => {
    if (!evaluation) return;
    const previousFocus = explanationTriggerRef.current ?? document.activeElement;
    const frame = requestAnimationFrame(() => modalCloseRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setEvaluation(null);
      if (event.key === 'Tab') {
        const focusable = Array.from(
          modalRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), summary') ?? [],
        );
        const first = focusable[0],
          last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [evaluation]);

  const resultMap = useMemo(() => new Map(grade?.results.map((item) => [item.id, item]) || []), [grade]);
  const questionList = useMemo(
    () =>
      worksheet?.questions.filter(
        (question) => !onlyWrong || (grade && !resultMap.get(question.id)?.correct),
      ) || [],
    [worksheet, onlyWrong, grade, resultMap],
  );
  const pages = Math.max(1, Math.ceil(questionList.length / pageSize));
  const currentPage = Math.min(page, pages);
  const visibleQuestions = questionList.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const answered = useMemo(() => Object.values(answers).filter((answer) => answer.trim()).length, [answers]);
  const filteredMistakes = useMemo(
    () =>
      filterMistakes(mistakes, {
        operator: mistakeOperator,
        difficulty: mistakeDifficulty,
        status: mistakeStatus,
      }),
    [mistakes, mistakeOperator, mistakeDifficulty, mistakeStatus],
  );
  const mistakePages = Math.max(1, Math.ceil(filteredMistakes.length / pageSize));
  const currentMistakePage = Math.min(mistakePage, mistakePages);
  const visibleMistakes = filteredMistakes.slice(
    (currentMistakePage - 1) * pageSize,
    currentMistakePage * pageSize,
  );

  function changeOptions(update: Partial<Options>) {
    optionsCustomized = true;
    setSelectedPreset('');
    setOptions((previous) => ({ ...previous, ...update }));
  }
  function switchSection(next: Section) {
    setSection(next);
    setError('');
    setNotice(null);
  }
  function storeAttempts(next: Attempt[]) {
    setAttempts(next);
    try {
      localStorage.setItem(historyKey, JSON.stringify(next));
    } catch {
      setNotice({
        zh: '浏览器未允许保存历史，本次练习仍可正常使用。',
        en: 'Browser storage is unavailable. This practice session still works.',
      });
    }
  }
  function storeMistakes(next: Mistake[]) {
    setMistakes(next);
    const available = new Set(next.map((item) => item.key));
    setSelectedMistakes((previous) => new Set([...previous].filter((key) => available.has(key))));
    try {
      localStorage.setItem(MISTAKE_STORAGE_KEY, encodeMistakes(next));
    } catch {
      setStorageWarning(true);
    }
  }
  function storeChallengeRecords(next: ChallengeRecord[]) {
    setChallengeRecords(next);
    try {
      localStorage.setItem(CHALLENGE_STORAGE_KEY, encodeChallenges(next));
    } catch {
      setStorageWarning(true);
    }
  }
  function applyTeachingPreset(id: string) {
    const selected = presetOptions(id);
    if (!selected) {
      setSelectedPreset('');
      return;
    }
    changeOptions({ ...selected, seed: undefined });
    setSelectedPreset(id);
  }
  function retryMistakes(items: Mistake[]) {
    if (!items.length) return;
    const questions = items.map((item, index) => ({ ...item.question, id: String(index + 1) }));
    setWorksheet({
      seed: `mistakes-${newAttemptId()}`,
      options: { ...items[0].options, count: questions.length },
      questions,
    });
    setAnswers({});
    setGrade(null);
    setPage(1);
    setOnlyWrong(false);
    setShowAnswers(false);
    setEvaluation(null);
    setStartedAt(eventTimestamp());
    setElapsed(0);
    setSection('practice');
    setError('');
    setNotice({
      zh: `已载入 ${questions.length} 道原题进行错题重练；现有题目不会随左侧规则改变。`,
      en: `${questions.length} original questions loaded for review. Changing generation settings does not alter this worksheet.`,
    });
  }

  async function request<T>(label: string, url: string, body: unknown): Promise<T | null> {
    if (requestRef.current) return null;
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(label);
    setError('');
    setNotice(null);
    try {
      return await api<T>(url, body, controller.signal);
    } catch (failure) {
      if (failure instanceof Error && failure.name === 'AbortError')
        setNotice({
          zh: '请求已取消，当前内容已保留。',
          en: 'Request cancelled. Your current work is preserved.',
        });
      else
        setError(
          failure instanceof Error
            ? failure.message
            : t('请求失败，请重试。', 'Request failed. Please try again.'),
        );
      return null;
    } finally {
      requestRef.current = null;
      setBusy('');
    }
  }

  async function generate(nextOptions: Options = options) {
    const submitted: Options = { ...nextOptions, seed: nextOptions.seed?.trim() || undefined };
    let data: Worksheet | null = null;
    if (submitted.count >= 300) {
      if (requestRef.current) return;
      const controller = new AbortController();
      requestRef.current = controller;
      setBusy('generate');
      setError('');
      setNotice(null);
      setGenerationProgress({ generated: 0, requested: submitted.count, preview: [] });
      const timeout = setTimeout(() => controller.abort(), 35_000);
      try {
        const response = await fetch('/api/math/generate/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ options: submitted }),
          signal: controller.signal,
        });
        data = await readWorksheetStream(
          response,
          (generated, requested, preview) => setGenerationProgress({ generated, requested, preview }),
          controller.signal,
        );
      } catch (failure) {
        setError(
          controller.signal.aborted
            ? t(
                '生成已取消或超时，原练习卷已保留。',
                'Generation cancelled or timed out; previous worksheet preserved.',
              )
            : failure instanceof Error
              ? failure.message
              : '生成失败。',
        );
      } finally {
        clearTimeout(timeout);
        requestRef.current = null;
        setBusy('');
        setGenerationProgress(null);
      }
    } else data = await request<Worksheet>('generate', '/api/math/generate', { options: submitted });
    if (!data) return;
    setWorksheet(data);
    setAnswers({});
    setGrade(null);
    setPage(1);
    setOnlyWrong(false);
    setShowAnswers(false);
    setEvaluation(null);
    setStartedAt(eventTimestamp());
    setElapsed(0);
    setSection('practice');
    setNotice({
      zh: `已生成 ${data.questions.length.toLocaleString()} 道题，计时已开始。`,
      en: `${data.questions.length.toLocaleString()} questions ready. The timer has started.`,
    });
  }

  async function submitAnswers() {
    if (!worksheet || grade) return;
    const data = await request<Grade>('grade', '/api/math/grade', {
      questions: worksheet.questions.map(({ id, expression, kind }) => ({ id, expression, kind })),
      answers,
    });
    if (!data) return;
    const duration = startedAt ? eventTimestamp() - startedAt : elapsed;
    setGrade(data);
    setElapsed(duration);
    setPage(1);
    const attempt: Attempt = {
      id: newAttemptId(),
      date: new Date().toISOString(),
      count: data.total,
      correct: data.correct,
      accuracy: data.accuracy,
      elapsed: duration,
      seed: worksheet.seed,
      options: worksheet.options,
    };
    storeAttempts([attempt, ...attempts].slice(0, 50));
    storeMistakes(recordWorksheetResults(mistakes, worksheet, data));
  }

  function restart() {
    setAnswers({});
    setGrade(null);
    setOnlyWrong(false);
    setPage(1);
    setShowAnswers(false);
    setEvaluation(null);
    setStartedAt(eventTimestamp());
    setElapsed(0);
    setError('');
    setNotice(null);
  }

  async function explain(expression: string, kind: 'normal' | 'remainder') {
    explanationTriggerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const data = await request<CalculationExplanation>('evaluate', '/api/math/evaluate', {
      expression,
      steps: true,
      kind,
    });
    if (data) setEvaluation(data);
  }

  function printWorksheet(mode: 'questions' | 'answers' = 'questions') {
    if (!worksheet) return;
    setPrintMode(mode);
    setPrinting(true);
    document.body.classList.add('math-print-mode');
    if (printTimerRef.current !== null) window.clearTimeout(printTimerRef.current);
    printTimerRef.current = window.setTimeout(() => {
      printTimerRef.current = null;
      window.print();
    }, 150);
  }

  async function newCards(level = challengeLevel) {
    const data = await request<{ numbers: number[]; seed: string }>('24-new', '/api/math/24', {
      action: 'new',
    });
    if (data) {
      setCards(data.numbers);
      setCardSeed(data.seed);
      setCardExpression('');
      setCardResult(null);
      setHint('');
      setChallengeLevel(level);
      setCardStartedAt(eventTimestamp());
      setCardElapsed(0);
      setCardRoundDone(false);
      setCardAssisted(false);
    }
  }

  async function checkCards() {
    if (cardRoundDone || cardStartedAt === null) return;
    const data = await request<{ correct: boolean; answer: string; message: string; rpn?: string[] }>(
      '24-check',
      '/api/math/24',
      { action: 'check', numbers: cards, expression: cardExpression },
    );
    if (data) {
      setCardResult(data);
      if (data.correct) {
        const duration = eventTimestamp() - cardStartedAt;
        setCardElapsed(Math.min(duration, cardLimit));
        setCardRoundDone(true);
        if (!cardAssisted && duration < cardLimit)
          storeChallengeRecords(
            recordChallenge(challengeRecords, {
              id: newAttemptId(),
              date: new Date().toISOString(),
              level: challengeLevel,
              elapsed: duration,
              numbers: cards,
              assisted: false,
            }),
          );
      }
    }
  }

  async function revealHint() {
    if (cardRoundDone) return;
    const data = await request<{ solution: string | null }>('24-hint', '/api/math/24', {
      action: 'hint',
      numbers: cards,
    });
    if (data) {
      setHint(data.solution || t('这组数字没有可用解答。', 'No solution was found for these numbers.'));
      setCardAssisted(true);
    }
  }

  const tabs = [
    { id: 'practice' as Section, label: t('出题与练习', 'Generate & practice'), icon: ListChecks },
    { id: 'statistics' as Section, label: t('平均数练习', 'Mean practice'), icon: ChartColumn },
    { id: 'comparison' as Section, label: t('比较大小', 'Compare numbers'), icon: Scale },
    { id: 'mistakes' as Section, label: t('错题本', 'Review book'), icon: BookOpen },
    { id: 'history' as Section, label: t('练习记录', 'History'), icon: History },
    { id: '24' as Section, label: t('24 点挑战', '24 challenge'), icon: Shuffle },
    { id: 'ocr' as Section, label: t('拍照改卷', 'Photo grading'), icon: Sparkles },
  ];

  return (
    <div className="math-workspace" lang={language === 'zh' ? 'zh-CN' : 'en'}>
      <div className="math-heading">
        <div>
          <div className="math-eyebrow">LEARN · PRACTICE · UNDERSTAND</div>
          <h1>
            {t('四则运算实验室', 'Arithmetic lab')}
            <span>01 / MATH</span>
          </h1>
          <p>
            {t(
              '从一张练习纸开始，探索正确、可定制、可复用的软件。',
              'Start with a worksheet. Explore software that is correct, configurable, and reusable.',
            )}
          </p>
        </div>
        <button
          className="math-btn math-btn-soft"
          onClick={() => setLanguage(language === 'zh' ? 'en' : 'zh')}
          aria-label={t('切换为英文', 'Switch to Chinese')}
        >
          <Languages size={17} />
          {language === 'zh' ? 'English' : '中文'}
        </button>
      </div>
      <nav className="math-tabs" aria-label={t('四则运算功能', 'Arithmetic features')}>
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={section === id ? 'active' : ''}
            onClick={() => switchSection(id)}
            aria-current={section === id ? 'page' : undefined}
          >
            <Icon size={17} />
            {label}
            {id === 'history' && attempts.length > 0 && <span>{attempts.length}</span>}
            {id === 'mistakes' && mistakes.some((item) => !item.resolved) && (
              <span>{mistakes.filter((item) => !item.resolved).length}</span>
            )}
          </button>
        ))}
      </nav>

      {storageWarning && (
        <div className="math-message math-error" role="status">
          <CircleAlert size={18} />
          <span>
            {t(
              '部分本地记录无法读取或保存，已跳过无效内容。本次练习仍可继续，刷新后请检查记录是否保留。',
              'Some local records could not be read or saved. Invalid entries were ignored; practice still works. Check persistence after reloading.',
            )}
          </span>
          <button
            aria-label={t('关闭存储提示', 'Dismiss storage notice')}
            onClick={() => setStorageWarning(false)}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {configError && (
        <div className="math-message math-error" role="alert">
          <CircleAlert size={18} />
          <span>
            {t('无法连接运算服务，请重试后生成题目。', 'The arithmetic service could not be reached.')}
          </span>
          <button
            onClick={() => {
              setConfigError(false);
              setConfigRetry((value) => value + 1);
            }}
          >
            {t('重试连接', 'Retry')}
          </button>
        </div>
      )}
      {error && (
        <div className="math-message math-error" role="alert">
          <CircleAlert size={18} />
          <span>{localizedMessage(error, language)}</span>
          <button aria-label={t('关闭提示', 'Dismiss error')} onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}
      {notice && (
        <div className="math-message math-notice" role="status">
          <Check size={17} />
          <span>{notice[language]}</span>
        </div>
      )}
      {generationProgress && (
        <section className="math-stream-progress" aria-label={t('生成进度', 'Generation progress')}>
          <p aria-live="polite">
            {generationProgress.generated} / {generationProgress.requested}{' '}
            {t(
              '题已生成，完成前不能批改或导出。',
              'questions generated; unavailable for grading or export until complete.',
            )}
          </p>
          <progress
            aria-label={t('生成进度', 'Generation progress')}
            max={generationProgress.requested}
            value={generationProgress.generated}
          />
          <ol>
            {generationProgress.preview.map((question) => (
              <li key={question.id}>{displayExpression(question.expression)} = ?</li>
            ))}
          </ol>
        </section>
      )}
      {busy && (
        <div className="math-message math-loading" role="status">
          <LoaderCircle size={18} className="spin" />
          <span>
            {busy === 'generate'
              ? t(
                  '正在生成并校验唯一题目…大批量题目可能需要稍等。',
                  'Generating and validating unique questions… Large worksheets may take a moment.',
                )
              : t('正在处理，请稍候…', 'Working, please wait…')}
          </span>
          <button onClick={() => requestRef.current?.abort()}>
            <X size={15} />
            {t('取消', 'Cancel')}
          </button>
        </div>
      )}

      {section === 'practice' && (
        <>
          <div className="math-workbench">
            <section className="math-panel math-settings">
              <div className="math-panel-title">
                <span className="math-step">01</span>
                <div>
                  <h2>{t('定制你的练习', 'Make it your own')}</h2>
                  <p>{t('先选规则，再生成题目。', 'Choose the rules, then generate.')}</p>
                </div>
                <Settings2 size={19} />
              </div>
              <div className="math-field math-teaching-presets">
                <label htmlFor="math-teaching-preset">{t('教学参考模板', 'Teaching examples')}</label>
                <select
                  id="math-teaching-preset"
                  value={selectedPreset}
                  disabled={!!busy}
                  onChange={(event) => applyTeachingPreset(event.target.value)}
                >
                  <option value="">{t('自定义规则', 'Custom rules')}</option>
                  {TEACHING_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset[language]}
                    </option>
                  ))}
                </select>
                <p className="math-help">
                  {t(
                    '年级名称仅作为可修改的出题参考，不代表课程标准。选择后仍可调整下方规则。',
                    'Grade labels are editable teaching examples, not official curriculum standards. You can change every setting below.',
                  )}
                </p>
              </div>
              <div className="math-field">
                <label htmlFor="math-count">{t('题目数量', 'Question count')}</label>
                <div className="math-count-input">
                  <input
                    id="math-count"
                    type="number"
                    min={1}
                    max={maximum}
                    value={options.count}
                    onChange={(event) => changeOptions({ count: Number(event.target.value) })}
                    disabled={!!busy}
                  />
                  <span>{t('道', 'items')}</span>
                </div>
                <div className="math-presets">
                  {[20, 300, 10000].map((count) => (
                    <button
                      key={count}
                      disabled={!!busy}
                      className={options.count === count ? 'selected' : ''}
                      onClick={() => changeOptions({ count })}
                    >
                      {count === 20
                        ? t('日常 20 题', 'Daily · 20')
                        : count === 300
                          ? t('周练 300 题', 'Weekly · 300')
                          : t('挑战 10,000 题', '10,000 unique')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="math-field">
                <label>{t('运算符', 'Operations')}</label>
                <div className="math-operators">
                  {['+', '-', '*', '/'].map((operator) => (
                    <button
                      key={operator}
                      className={options.operators.includes(operator) ? 'selected' : ''}
                      aria-pressed={options.operators.includes(operator)}
                      disabled={!!busy || remainder}
                      onClick={() =>
                        changeOptions({
                          operators: options.operators.includes(operator)
                            ? options.operators.filter((item) => item !== operator)
                            : [...options.operators, operator],
                        })
                      }
                    >
                      {displayExpression(operator)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="math-fields-two">
                <div className="math-field">
                  <label htmlFor="math-min">{t('数值下限', 'Minimum operand')}</label>
                  <input
                    id="math-min"
                    type="number"
                    min={-1000000}
                    max={1000000}
                    value={options.min}
                    onChange={(event) => changeOptions({ min: Number(event.target.value) })}
                    disabled={!!busy}
                  />
                </div>
                <div className="math-field">
                  <label htmlFor="math-max">{t('数值上限', 'Maximum operand')}</label>
                  <input
                    id="math-max"
                    type="number"
                    min={-1000000}
                    max={1000000}
                    value={options.max}
                    onChange={(event) => changeOptions({ max: Number(event.target.value) })}
                    disabled={!!busy}
                  />
                </div>
              </div>
              <div className="math-fields-two">
                <div className="math-field">
                  <label htmlFor="math-operator-count">{t('每题运算符数', 'Operations per question')}</label>
                  <select
                    id="math-operator-count"
                    value={options.operatorCount}
                    onChange={(event) => changeOptions({ operatorCount: Number(event.target.value) })}
                    disabled={!!busy || remainder}
                  >
                    {[1, 2, 3, 4].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="math-field">
                  <label htmlFor="math-division">{t('除法规则', 'Division mode')}</label>
                  <select
                    id="math-division"
                    value={options.divisionMode}
                    onChange={(event) => {
                      const mode = event.target.value as Options['divisionMode'];
                      changeOptions(
                        mode === 'remainder'
                          ? {
                              divisionMode: mode,
                              operators: ['/'],
                              operatorCount: 1,
                              fractions: false,
                              allowNegative: false,
                              parentheses: false,
                              min: Math.max(0, options.min),
                              max: Math.max(1, options.max),
                            }
                          : { divisionMode: mode, fractions: mode === 'exact' ? false : options.fractions },
                      );
                    }}
                    disabled={!!busy}
                  >
                    <option value="exact">{t('整除', 'Exact integer')}</option>
                    <option value="fraction">{t('允许分数结果', 'Fraction result')}</option>
                    <option value="remainder">{t('商与余数', 'Quotient & remainder')}</option>
                  </select>
                </div>
              </div>
              {remainder && (
                <p className="math-help">
                  {t(
                    '余数模式仅生成两个非负整数的除法题。答题格式：商 r 余数，例如 3 r 1。',
                    'Remainder mode uses two non-negative integers and one division. Enter quotient r remainder, e.g. 3 r 1.',
                  )}
                </p>
              )}
              <div className="math-checkboxes">
                <label>
                  <input
                    type="checkbox"
                    checked={options.parentheses}
                    disabled={!!busy || remainder}
                    onChange={(event) => changeOptions({ parentheses: event.target.checked })}
                  />
                  {t('允许括号', 'Allow parentheses')}
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={options.allowNegative}
                    disabled={!!busy || remainder}
                    onChange={(event) => changeOptions({ allowNegative: event.target.checked })}
                  />
                  {t('允许负数及负中间结果', 'Allow negatives & intermediate results')}
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={options.fractions}
                    disabled={!!busy || remainder}
                    onChange={(event) =>
                      changeOptions({
                        fractions: event.target.checked,
                        divisionMode: event.target.checked ? 'fraction' : options.divisionMode,
                      })
                    }
                  />
                  {t('生成分数操作数', 'Include fraction operands')}
                </label>
              </div>
              <details className="math-advanced">
                <summary>
                  {t('答案范围与复现设置', 'Answer range & reproducibility')}
                  <ChevronRight size={15} />
                </summary>
                <div className="math-fields-two">
                  <div className="math-field">
                    <label htmlFor="math-result-min">{t('答案下限', 'Minimum answer')}</label>
                    <input
                      id="math-result-min"
                      type="number"
                      value={options.resultMin}
                      disabled={!!busy}
                      onChange={(event) => changeOptions({ resultMin: Number(event.target.value) })}
                    />
                  </div>
                  <div className="math-field">
                    <label htmlFor="math-result-max">{t('答案上限', 'Maximum answer')}</label>
                    <input
                      id="math-result-max"
                      type="number"
                      value={options.resultMax}
                      disabled={!!busy}
                      onChange={(event) => changeOptions({ resultMax: Number(event.target.value) })}
                    />
                  </div>
                </div>
                <div className="math-field">
                  <label htmlFor="math-denominator">{t('分数分母上限', 'Maximum denominator')}</label>
                  <input
                    id="math-denominator"
                    type="number"
                    min={2}
                    max={12}
                    value={options.denominatorMax}
                    disabled={!!busy || !options.fractions}
                    onChange={(event) => changeOptions({ denominatorMax: Number(event.target.value) })}
                  />
                </div>
                <div className="math-field">
                  <label htmlFor="math-seed">{t('复现种子（可选）', 'Seed (optional)')}</label>
                  <input
                    id="math-seed"
                    value={options.seed || ''}
                    maxLength={64}
                    disabled={!!busy}
                    onChange={(event) => changeOptions({ seed: event.target.value })}
                    placeholder={t('留空生成新一组题', 'Leave empty for a new worksheet')}
                  />
                </div>
                <p className="math-help">
                  {t(
                    '相同规则与种子可复现同一组题。规则过窄时可能无法生成指定数量，系统会明确报错。',
                    'The same rules and seed reproduce a worksheet. A range that is too narrow may not provide enough unique questions.',
                  )}
                </p>
              </details>
              <button
                className="math-btn math-btn-primary math-generate"
                disabled={!!busy || !config}
                onClick={() => generate()}
              >
                {busy === 'generate' ? <LoaderCircle size={17} className="spin" /> : <Play size={17} />}
                {t('生成练习', 'Generate worksheet')}
                <ArrowRight size={17} />
              </button>
              <p className="math-settings-note">
                {t(
                  '以有理数精确计算，服务器校验结果与去重。',
                  'Exact rational arithmetic, validated and deduplicated on the server.',
                )}
              </p>
            </section>

            <section className={worksheet ? 'math-practice-area ' + styles.sheet : 'math-practice-area'}>
              <div className="math-practice-heading">
                <div>
                  <span className="math-kicker">YOUR PRACTICE SPACE</span>
                  <h2>
                    {worksheet
                      ? t('专注这一题，进步一点点。', 'One question. One step forward.')
                      : t('准备好，开始一次小练习。', 'Ready for a little practice?')}
                  </h2>
                </div>
                <div className="math-timer">
                  <Clock3 size={17} />
                  <strong>{timeText(elapsed)}</strong>
                  <span>
                    {grade
                      ? t('已结束', 'Finished')
                      : worksheet
                        ? t('练习计时', 'Elapsed')
                        : t('等待开始', 'Ready')}
                  </span>
                </div>
              </div>
              {worksheet ? (
                <>
                  <div className="math-session-bar">
                    <div className={styles.progress}>
                      <label htmlFor="worksheet-progress">
                        {t('已完成', 'Answered')}{' '}
                        <b>
                          {answered} / {worksheet.questions.length}
                        </b>{' '}
                        {t('题', 'questions')}
                      </label>
                      <progress
                        id="worksheet-progress"
                        aria-label={t('作答进度', 'Answer progress')}
                        value={answered}
                        max={worksheet.questions.length}
                      />
                    </div>
                    <button className="math-inline" onClick={restart} disabled={!!busy}>
                      <RotateCcw size={14} />
                      {t('重做此卷', 'Start over')}
                    </button>
                  </div>
                  {grade && (
                    <div
                      className="math-grade-summary"
                      role="status"
                      data-outcome={grade.correct === grade.total ? 'success' : 'review'}
                    >
                      <div
                        className="math-score-ring"
                        style={
                          {
                            '--score': `${Math.max(0, Math.min(100, grade.accuracy * 100))}%`,
                          } as CSSProperties
                        }
                      >
                        <strong>
                          {(grade.accuracy * 100).toFixed(1)}
                          <small>%</small>
                        </strong>
                      </div>
                      <div>
                        <span className={styles.badge}>
                          {grade.correct === grade.total
                            ? t('全部正确', 'All correct')
                            : t('批改完成', 'Graded')}
                        </span>
                        <h3>
                          {t(
                            `答对 ${grade.correct} / ${grade.total} 道`,
                            `${grade.correct} of ${grade.total} correct`,
                          )}
                        </h3>
                        <p>
                          {t(
                            `作答 ${grade.answered} 道 · 用时 ${timeText(elapsed)} · 未作答计为未正确`,
                            `${grade.answered} answered · ${timeText(elapsed)} elapsed · Blanks count as incorrect`,
                          )}
                        </p>
                      </div>
                      {grade.correct === grade.total ? <Check size={27} /> : <BookOpen size={27} />}
                    </div>
                  )}
                  <div className="math-worksheet-toolbar">
                    <div>
                      {grade && (
                        <button
                          className={onlyWrong ? 'active' : ''}
                          onClick={() => {
                            setOnlyWrong(!onlyWrong);
                            setPage(1);
                          }}
                        >
                          {t('只看错题', 'Incorrect only')}
                        </button>
                      )}
                      <button
                        className={showAnswers ? 'active' : ''}
                        onClick={() => setShowAnswers(!showAnswers)}
                      >
                        {showAnswers ? t('隐藏答案', 'Hide answers') : t('显示答案', 'Show answers')}
                      </button>
                    </div>
                    <span>
                      {t(
                        '分数可输入 1/2；小数按精确值比较',
                        'Fractions: 1/2. Decimals are compared exactly.',
                      )}
                    </span>
                  </div>
                  <div className="math-question-grid">
                    {visibleQuestions.map((question) => (
                      <PracticeQuestion
                        key={worksheet.seed + ':' + question.id}
                        question={question}
                        number={worksheet.questions.indexOf(question) + 1}
                        answer={answers[question.id] || ''}
                        result={resultMap.get(question.id)}
                        busy={!!busy}
                        showAnswers={showAnswers}
                        onAnswer={(value) =>
                          setAnswers((previous) => ({ ...previous, [question.id]: value }))
                        }
                        explain={explain}
                        language={language}
                      />
                    ))}
                  </div>
                  {!questionList.length && (
                    <div className="math-all-correct">
                      <Check size={30} />
                      <h3>{t('本次没有错题', 'No incorrect answers')}</h3>
                      <p>
                        {t('可以换一组规则，继续挑战。', 'Try another set of rules for your next challenge.')}
                      </p>
                    </div>
                  )}
                  <div className="math-pagination">
                    <span>
                      {t(
                        `第 ${currentPage} / ${pages} 页 · 每页 ${pageSize} 题`,
                        `Page ${currentPage} of ${pages} · ${pageSize} per page`,
                      )}
                    </span>
                    <div>
                      <button
                        aria-label={t('上一页', 'Previous page')}
                        disabled={currentPage <= 1}
                        onClick={() => setPage(currentPage - 1)}
                      >
                        <ChevronLeft size={17} />
                      </button>
                      <button
                        aria-label={t('下一页', 'Next page')}
                        disabled={currentPage >= pages}
                        onClick={() => setPage(currentPage + 1)}
                      >
                        <ChevronRight size={17} />
                      </button>
                    </div>
                  </div>
                  <div className="math-submit-row">
                    <p>
                      {t(
                        '批改会检查整张练习卷，包含其他分页中的题目。',
                        'Grading checks the entire worksheet, including other pages.',
                      )}
                    </p>
                    <button
                      className="math-btn math-btn-primary"
                      onClick={submitAnswers}
                      disabled={!!busy || !!grade}
                    >
                      <ListChecks size={17} />
                      {grade ? t('批改已完成', 'Graded') : t('提交整卷批改', 'Grade worksheet')}
                    </button>
                  </div>
                  <div className="math-export-panel">
                    <div>
                      <h3>
                        <Printer size={17} />
                        {t('带走这张练习纸', 'Take your worksheet with you')}
                      </h3>
                      <p>
                        {t(
                          '打印全部题目，或导出可复现的 JSON 文件。',
                          'Print every question or export a reproducible JSON file.',
                        )}
                      </p>
                    </div>
                    <div className="math-paper-fields">
                      <label htmlFor="math-paper-title">
                        {t('试卷标题', 'Paper title')}
                        <input
                          id="math-paper-title"
                          value={paperTitle}
                          maxLength={60}
                          onChange={(event) => setPaperTitle(event.target.value)}
                          placeholder={t('四则运算练习', 'Arithmetic worksheet')}
                        />
                      </label>
                      <label htmlFor="math-paper-class">
                        {t('班级（可留空）', 'Class (optional)')}
                        <input
                          id="math-paper-class"
                          value={paperClass}
                          maxLength={40}
                          onChange={(event) => setPaperClass(event.target.value)}
                        />
                      </label>
                      <label htmlFor="math-paper-footer">
                        {t('页脚提示（可选）', 'Footer note (optional)')}
                        <input
                          id="math-paper-footer"
                          value={paperFooter}
                          maxLength={80}
                          onChange={(event) => setPaperFooter(event.target.value)}
                        />
                      </label>
                    </div>
                    <div className="math-print-options">
                      <label>
                        {t('列数', 'Columns')}
                        <select
                          value={printColumns}
                          onChange={(event) => setPrintColumns(Number(event.target.value))}
                        >
                          {[1, 2, 3, 4].map((value) => (
                            <option value={value} key={value}>
                              {value}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t('行间距', 'Row gap')}
                        <select
                          value={printGap}
                          onChange={(event) => setPrintGap(Number(event.target.value))}
                        >
                          {[12, 22, 36, 52].map((value) => (
                            <option value={value} key={value}>
                              {value} px
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="math-print-check">
                        <input
                          type="checkbox"
                          checked={printAnswers}
                          onChange={(event) => setPrintAnswers(event.target.checked)}
                        />
                        {t('附答案', 'Answers')}
                      </label>
                      <button
                        className="math-btn math-btn-soft"
                        onClick={() => printWorksheet('questions')}
                        disabled={printing}
                      >
                        <Printer size={15} />
                        {t('试卷 / PDF', 'Worksheet / PDF')}
                      </button>
                      <button
                        className="math-btn math-btn-soft"
                        onClick={() => printWorksheet('answers')}
                        disabled={printing}
                      >
                        <Printer size={15} />
                        {t('独立答案卷 / PDF', 'Answer sheet / PDF')}
                      </button>
                    </div>
                    <p className="math-help">
                      {t(
                        '在系统打印窗口中选择“另存为 PDF”。试卷与答案卷分别生成；班级与页脚只用于本地打印。',
                        "Choose Save as PDF in your browser's print dialog. Worksheet and answer sheet are separate; class and footer stay in this browser.",
                      )}
                    </p>
                    <div className="math-downloads">
                      <button
                        className="math-inline"
                        onClick={() =>
                          downloadJson(`worksheet-${worksheet.seed}.json`, {
                            seed: worksheet.seed,
                            options: worksheet.options,
                            questions: worksheet.questions.map(({ id, expression, kind }) => ({
                              id,
                              expression,
                              kind,
                            })),
                          })
                        }
                      >
                        <Download size={15} />
                        {t('题目 JSON', 'Questions JSON')}
                      </button>
                      <button
                        className="math-inline"
                        onClick={() =>
                          downloadJson(`answers-${worksheet.seed}.json`, {
                            seed: worksheet.seed,
                            options: worksheet.options,
                            questions: worksheet.questions,
                          })
                        }
                      >
                        <Download size={15} />
                        {t('题目与答案 JSON', 'Questions & answers JSON')}
                      </button>
                      <code title={worksheet.seed}>Seed: {worksheet.seed}</code>
                    </div>
                  </div>
                </>
              ) : (
                <div className="math-empty-practice">
                  <div className="math-empty-art" aria-hidden="true">
                    <div className="math-mini-paper">
                      <span>
                        01 &nbsp; 24 + 18 = <i />
                      </span>
                      <span>
                        02 &nbsp; 8 × 6 − 9 = <i />
                      </span>
                      <span>
                        03 &nbsp; (36 + 4) ÷ 5 = <i />
                      </span>
                      <b>
                        <Check size={23} />
                      </b>
                    </div>
                    <span className="math-floating-symbol">÷</span>
                    <span className="math-floating-plus">+</span>
                  </div>
                  <h3>{t('每一份练习，都可以刚刚好。', 'A worksheet that fits.')}</h3>
                  <p>
                    {t(
                      '调整左侧规则，生成一份属于你的练习。\n支持 300 道周练，也支持一万道不重复题目。',
                      'Choose your rules to create a worksheet.\nFrom 300 weekly exercises to 10,000 unique questions.',
                    )}
                  </p>
                  <div className="math-empty-features">
                    <span>
                      <Check size={14} />
                      {t('精确分数', 'Exact fractions')}
                    </span>
                    <span>
                      <Check size={14} />
                      {t('自动批改', 'Auto grading')}
                    </span>
                    <span>
                      <Check size={14} />
                      {t('打印与导出', 'Print & export')}
                    </span>
                  </div>
                </div>
              )}
            </section>
          </div>
          <section className="math-engine-note">
            <BookOpen size={21} />
            <div>
              <h3>{t('从表达式，到可解释的结果', 'From an expression to an explainable result')}</h3>
              <p>
                {t(
                  '表达式使用调度场算法转换为逆波兰表达式，再用精确有理数求值。四则运算与 24 点复用同一计算核心。',
                  'The shunting-yard algorithm converts expressions to reverse Polish notation. Exact rational evaluation is shared by worksheets and the 24 challenge.',
                )}
              </p>
            </div>
          </section>
        </>
      )}

      {section === 'history' && (
        <section className="math-panel math-history">
          <div className="math-panel-title">
            <History size={21} />
            <div>
              <h2>{t('看见每一次练习', 'See your practice over time')}</h2>
              <p>
                {t(
                  '最多保存 50 条当前浏览器的练习摘要，不是云端同步。重做会按原规则与种子重新出题。',
                  'Up to 50 summaries are stored in this browser only. Retry regenerates the original rules and seed.',
                )}
              </p>
            </div>
            <button
              className="math-inline"
              disabled={!attempts.length || !!busy}
              onClick={() => storeAttempts([])}
            >
              <Eraser size={16} />
              {t('清空记录', 'Clear history')}
            </button>
          </div>
          {attempts.length ? (
            <div className="math-history-list">
              {attempts.map((attempt) => (
                <article key={attempt.id}>
                  <div className="math-history-icon">
                    <ListChecks size={20} />
                  </div>
                  <div className="math-history-info">
                    <h3>
                      {t(
                        `${attempt.count.toLocaleString()} 道四则运算`,
                        `${attempt.count.toLocaleString()} arithmetic questions`,
                      )}
                    </h3>
                    <p>
                      {new Date(attempt.date).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-GB')}
                      <span>·</span>
                      {timeText(attempt.elapsed)}
                    </p>
                    <small title={attempt.seed}>Seed: {attempt.seed}</small>
                  </div>
                  <div className="math-history-score">
                    <strong>{(attempt.accuracy * 100).toFixed(1)}%</strong>
                    <span>
                      {attempt.correct} / {attempt.count}
                    </span>
                  </div>
                  <button
                    className="math-btn math-btn-soft"
                    disabled={!!busy || !config}
                    onClick={() => {
                      const retryOptions = { ...attempt.options, seed: attempt.seed };
                      changeOptions(retryOptions);
                      void generate(retryOptions);
                    }}
                  >
                    <RotateCcw size={15} />
                    {t('重做', 'Retry')}
                  </button>
                  <button
                    className="math-icon-button"
                    disabled={!!busy}
                    aria-label={t('删除此记录', 'Delete this record')}
                    onClick={() => storeAttempts(attempts.filter((item) => item.id !== attempt.id))}
                  >
                    <Trash2 size={17} />
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="math-blank">
              <History size={36} />
              <h3>{t('你的下一次进步，从这里留下记录。', 'Your next step forward starts here.')}</h3>
              <p>
                {t(
                  '完成整卷批改后，会自动保存准确率、用时和复现信息。',
                  'After grading, the score, time, and reproducibility details are saved here.',
                )}
              </p>
              <button className="math-btn math-btn-primary" onClick={() => switchSection('practice')}>
                {t('开始练习', 'Start practice')}
                <ArrowRight size={16} />
              </button>
            </div>
          )}
        </section>
      )}

      {section === '24' && (
        <div className="math-24-layout">
          <section className="math-panel math-24-board">
            <div className="math-panel-title">
              <span className="math-step">24</span>
              <div>
                <h2>{t('四个数字，一个目标。', 'Four numbers. One goal.')}</h2>
                <p>
                  {t(
                    '每个数字恰好使用一次，用 + − × ÷ 和括号算出 24。',
                    'Use each number exactly once with + − × ÷ and parentheses to make 24.',
                  )}
                </p>
              </div>
            </div>
            <div className="math-challenge-meta">
              <label htmlFor="math-challenge-level">
                {t('限时关卡', 'Timed stage')}
                <select
                  id="math-challenge-level"
                  value={challengeLevel}
                  disabled={!!busy}
                  onChange={(event) => {
                    setChallengeLevel(Number(event.target.value));
                    setCards([]);
                    setCardStartedAt(null);
                    setCardElapsed(0);
                    setCardRoundDone(false);
                    setCardResult(null);
                    setHint('');
                  }}
                >
                  {[1, 2, 3, 4, 5].map((level) => (
                    <option value={level} key={level}>
                      {t(
                        '第 ' + level + ' 关 · ' + challengeLimit(level) / 1000 + ' 秒',
                        'Stage ' + level + ' · ' + challengeLimit(level) / 1000 + 's',
                      )}
                    </option>
                  ))}
                </select>
              </label>
              <strong role="timer" aria-label={t('挑战剩余时间', 'Challenge time remaining')}>
                {timeText(Math.max(0, cardLimit - cardElapsed))}
              </strong>
            </div>
            <p className="math-help" role="status">
              {cardExpired
                ? t('本轮已超时，重新抽取开始新一轮。', 'Time is up. Draw again to start a new round.')
                : cardRoundDone && cardResult?.correct
                  ? cardAssisted
                    ? t(
                        '挑战已完成；使用提示的本轮不计入榜单。',
                        'Solved with a hint; this round is excluded from rankings.',
                      )
                    : t('挑战成功，已记录本地成绩。', 'Solved. Your local result was recorded.')
                  : t(
                      '逐关缩短限时；题目生成规则相同。查看提示后可继续学习，本轮不计入榜单。',
                      'Later stages shorten the time limit using the same puzzle rules. Hinted rounds are for practice and excluded from rankings.',
                    )}
            </p>
            <div className="math-playing-cards">
              {(cards.length ? cards : [null, null, null, null]).map((value, index) => (
                <div className={`math-playing-card ${index % 2 ? 'red' : ''}`} key={index}>
                  <small>
                    {value ?? '·'}
                    <span>{index % 2 ? '♦' : '♠'}</span>
                  </small>
                  <strong>{value ?? '?'}</strong>
                  <small>
                    {value ?? '·'}
                    <span>{index % 2 ? '♦' : '♠'}</span>
                  </small>
                </div>
              ))}
            </div>
            <div className="math-24-actions">
              <button
                className="math-btn math-btn-primary"
                onClick={() => newCards()}
                disabled={!!busy || !config}
              >
                <Shuffle size={17} />
                {cards.length ? t('换一组', 'New numbers') : t('抽取四个数字', 'Draw four numbers')}
              </button>
              {cards.length > 0 && (
                <button
                  className="math-btn math-btn-soft"
                  onClick={revealHint}
                  disabled={!!busy || cardRoundDone}
                >
                  <Lightbulb size={17} />
                  {t('查看一个解法', 'Reveal a solution')}
                </button>
              )}
              {cardRoundDone && cardResult?.correct && !cardExpired && (
                <button
                  className="math-btn math-btn-soft"
                  disabled={!!busy}
                  onClick={() => newCards(Math.min(5, challengeLevel + 1))}
                >
                  {challengeLevel < 5 ? t('进入下一关', 'Next stage') : t('再次挑战第5关', 'Replay stage 5')}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
            <form
              className="math-24-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (cards.length && cardExpression.trim()) void checkCards();
              }}
            >
              <label htmlFor="math-24-expression">{t('你的表达式', 'Your expression')}</label>
              <div>
                <input
                  id="math-24-expression"
                  value={cardExpression}
                  onChange={(event) => {
                    setCardExpression(event.target.value);
                    setCardResult(null);
                  }}
                  disabled={!cards.length || !!busy || cardRoundDone}
                  maxLength={256}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t('例如：(8 − 2) × (3 + 1)', 'Example: (8 - 2) * (3 + 1)')}
                />
                <button
                  className="math-btn math-btn-primary"
                  type="submit"
                  disabled={!cards.length || !cardExpression.trim() || !!busy || cardRoundDone}
                >
                  {t('验证', 'Check')}
                  <ArrowRight size={17} />
                </button>
              </div>
              <p>
                {t(
                  '支持键盘 * / 或 × ÷；不能拼接数字、使用幂运算或一元负号替代卡片。',
                  'Use * / or × ÷. Concatenation, exponents, and unary signs are not allowed.',
                )}
              </p>
            </form>
            {cardResult && (
              <div
                className={`math-card-result ${cardResult.correct && !cardExpired ? 'correct' : 'incorrect'}`}
                role="status"
              >
                {cardResult.correct && !cardExpired ? <Check size={20} /> : <CircleAlert size={20} />}
                <div>
                  <strong className={styles.badge}>
                    {cardExpired
                      ? t('本轮超时，成绩不计入榜单', 'Time expired; this result is not ranked')
                      : cardResult.correct
                        ? t('恰好是 24，挑战成功！', 'Exactly 24. Well solved!')
                        : t('再试一试', 'Try again')}
                  </strong>
                  <p>
                    {cardResult.message
                      ? localizedMessage(cardResult.message, language)
                      : `${t('结果', 'Result')}: ${cardResult.answer}`}
                  </p>
                  {cardResult.rpn && <code>RPN: {cardResult.rpn.join(' ')}</code>}
                </div>
              </div>
            )}
            {hint && (
              <div className="math-hint">
                <Lightbulb size={18} />
                <div>
                  <span>{t('一种可行思路', 'One possible solution')}</span>
                  <strong>{displayExpression(hint)}</strong>
                </div>
              </div>
            )}
            {cardSeed && <p className="math-seed-label">Seed: {cardSeed}</p>}
          </section>
          <aside className="math-24-note">
            <span className="math-kicker">THE SAME CORE, A NEW EXPERIENCE</span>
            <h3>{t('复用，而不是重新发明。', 'Reuse the core. Create a new experience.')}</h3>
            <p>
              {t(
                '24 点和四则运算共享表达式解析、运算优先级与精确求值能力。新的玩法，建立在已经验证的模块之上。',
                'The 24 challenge shares expression parsing, precedence, and exact evaluation with arithmetic practice. New features build on tested modules.',
              )}
            </p>
            <div>
              <span>01</span>
              {t('验证四张数字各使用一次', 'Validate each number is used once')}
            </div>
            <div>
              <span>02</span>
              {t('转换为逆波兰表达式', 'Convert to reverse Polish notation')}
            </div>
            <div>
              <span>03</span>
              {t('精确判断结果是否等于 24', 'Check the result equals 24 exactly')}
            </div>
          </aside>
        </div>
      )}

      {section === 'mistakes' && (
        <section className="math-panel math-mistakes">
          <div className="math-panel-title">
            <BookOpen size={21} />
            <div>
              <h2>{t('把待订正，变成已掌握。', 'Turn review into understanding.')}</h2>
              <p>
                {t(
                  '批改后自动归集，最多保存 ' +
                    MAX_MISTAKES +
                    ' 道原题。记录仅在当前浏览器保存，不上传错题本。',
                  'Incorrect and unanswered questions are collected after grading, up to ' +
                    MAX_MISTAKES +
                    '. The book stays in this browser.',
                )}
              </p>
            </div>
          </div>
          <div className="math-mistake-filters">
            <label>
              {t('运算符', 'Operation')}
              <select
                aria-label={t('错题运算符', 'Review operation')}
                value={mistakeOperator}
                onChange={(event) => {
                  setMistakeOperator(event.target.value);
                  setMistakePage(1);
                }}
              >
                <option value="all">{t('全部', 'All')}</option>
                {['+', '-', '*', '/'].map((operator) => (
                  <option value={operator} key={operator}>
                    {displayExpression(operator)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('难度', 'Difficulty')}
              <select
                aria-label={t('错题难度', 'Review difficulty')}
                value={mistakeDifficulty}
                onChange={(event) => {
                  setMistakeDifficulty(event.target.value);
                  setMistakePage(1);
                }}
              >
                <option value="all">{t('全部', 'All')}</option>
                <option value="basic">{t('基础', 'Basic')}</option>
                <option value="intermediate">{t('进阶', 'Intermediate')}</option>
                <option value="advanced">{t('挑战', 'Advanced')}</option>
              </select>
            </label>
            <label>
              {t('状态', 'Status')}
              <select
                aria-label={t('错题状态', 'Review status')}
                value={mistakeStatus}
                onChange={(event) => {
                  setMistakeStatus(event.target.value);
                  setMistakePage(1);
                }}
              >
                <option value="pending">{t('待订正', 'To review')}</option>
                <option value="resolved">{t('已掌握', 'Mastered')}</option>
                <option value="all">{t('全部', 'All')}</option>
              </select>
            </label>
          </div>
          <p className="math-help">
            {t(
              '难度按分数、负数、运算符数量和数值范围粗略划分，不评价学生能力。已掌握的题目再次答错会回到待订正。',
              'Difficulty is a simple rule based on fractions, signs, operation count, and operand range; it does not assess learners. A later mistake reopens an entry.',
            )}
          </p>
          <div className="math-review-actions">
            <button
              className="math-btn math-btn-primary"
              disabled={!!busy || !filteredMistakes.length}
              onClick={() => retryMistakes(filteredMistakes)}
            >
              <Play size={16} />
              {t(
                '重练筛选结果（' + filteredMistakes.length + '）',
                'Review filtered (' + filteredMistakes.length + ')',
              )}
            </button>
            <button
              className="math-btn math-btn-soft"
              disabled={!!busy || !selectedMistakes.size}
              onClick={() => retryMistakes(mistakes.filter((item) => selectedMistakes.has(item.key)))}
            >
              {t(
                '重练选中（' + selectedMistakes.size + '）',
                'Review selected (' + selectedMistakes.size + ')',
              )}
            </button>
            <button
              className="math-btn math-btn-soft"
              disabled={!!busy || !selectedMistakes.size}
              onClick={() => {
                storeMistakes(mistakes.filter((item) => !selectedMistakes.has(item.key)));
                setSelectedMistakes(new Set());
              }}
            >
              <Trash2 size={15} />
              {t('删除选中', 'Delete selected')}
            </button>
          </div>
          {visibleMistakes.length ? (
            <div className="math-review-list">
              {visibleMistakes.map((item) => (
                <article key={item.key}>
                  <label className="math-review-select">
                    <input
                      type="checkbox"
                      aria-label={t(
                        '选择错题 ' + item.question.expression,
                        'Select ' + item.question.expression,
                      )}
                      checked={selectedMistakes.has(item.key)}
                      onChange={(event) =>
                        setSelectedMistakes((previous) => {
                          const next = new Set(previous);
                          if (event.target.checked) next.add(item.key);
                          else next.delete(item.key);
                          return next;
                        })
                      }
                    />
                    <span>{displayExpression(item.question.expression)} = ?</span>
                  </label>
                  <p>
                    {t('累计待订正 ' + item.misses + ' 次', item.misses + ' misses')}
                    <b className={styles.badge} data-resolved={item.resolved}>
                      {item.resolved ? t('已掌握', 'Mastered') : t('待订正', 'Review')}
                    </b>
                    <span>
                      {new Date(item.lastSeen).toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-GB')}
                    </span>
                  </p>
                  <div>
                    <button className="math-inline" disabled={!!busy} onClick={() => retryMistakes([item])}>
                      <RotateCcw size={14} />
                      {t('重练此题', 'Review this question')}
                    </button>
                    <button
                      className="math-icon-button"
                      aria-label={t(
                        '删除错题 ' + item.question.expression,
                        'Delete ' + item.question.expression,
                      )}
                      onClick={() => {
                        storeMistakes(mistakes.filter((other) => other.key !== item.key));
                        setSelectedMistakes((previous) => {
                          const next = new Set(previous);
                          next.delete(item.key);
                          return next;
                        });
                      }}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="math-blank">
              <Check size={30} />
              <h3>{t('当前筛选下没有错题', 'No questions match these filters')}</h3>
              <p>{t('先完成一次批改，或调整筛选条件。', 'Grade a worksheet or change the filters.')}</p>
            </div>
          )}
          <div className="math-pagination">
            <span>
              {t(
                '第 ' +
                  currentMistakePage +
                  ' / ' +
                  mistakePages +
                  ' 页 · 共 ' +
                  filteredMistakes.length +
                  ' 道',
                'Page ' +
                  currentMistakePage +
                  ' of ' +
                  mistakePages +
                  ' · ' +
                  filteredMistakes.length +
                  ' questions',
              )}
            </span>
            <div>
              <button
                aria-label={t('错题上一页', 'Previous review page')}
                disabled={currentMistakePage <= 1}
                onClick={() => setMistakePage(currentMistakePage - 1)}
              >
                <ChevronLeft size={17} />
              </button>
              <button
                aria-label={t('错题下一页', 'Next review page')}
                disabled={currentMistakePage >= mistakePages}
                onClick={() => setMistakePage(currentMistakePage + 1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </section>
      )}

      {section === '24' && (
        <section className="math-panel math-challenge-records">
          <div className="math-panel-title">
            <History size={20} />
            <div>
              <h2>{t('本地挑战榜', 'Local challenge records')}</h2>
              <p>
                {t(
                  '最多保留30项无提示成绩，按关卡优先、用时升序排列。数据可在本地修改，不是公平竞技排名。',
                  'Up to 30 unassisted local results, ranked by stage then time. Browser data can be edited; these are practice records, not competitive rankings.',
                )}
              </p>
            </div>
          </div>
          {challengeRecords.length ? (
            <ol>
              {challengeRecords.map((item, index) => (
                <li key={item.id}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <strong>{t('第 ' + item.level + ' 关', 'Stage ' + item.level)}</strong>
                    <small>
                      {item.numbers.join(' · ')} ·{' '}
                      {new Date(item.date).toLocaleDateString(language === 'zh' ? 'zh-CN' : 'en-GB')}
                    </small>
                  </div>
                  <b>{timeText(item.elapsed)}</b>
                  <button
                    className="math-icon-button"
                    aria-label={t(
                      '删除第 ' + (index + 1) + ' 项挑战记录',
                      'Delete challenge result ' + (index + 1),
                    )}
                    onClick={() =>
                      storeChallengeRecords(challengeRecords.filter((other) => other.id !== item.id))
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="math-help">
              {t(
                '限时内独立解答成功后，成绩会出现在这里。',
                'Solve a puzzle without hints before the timer ends to record a result.',
              )}
            </p>
          )}
        </section>
      )}

      <div hidden={section !== 'statistics'}>
        <MathStatistics language={language} />
      </div>
      <div hidden={section !== 'comparison'}>
        <MathNumberComparison language={language} />
      </div>
      {section === 'ocr' && <MathOCRPanel language={language} />}
      {evaluation && (
        <div className="math-modal-backdrop" onClick={() => setEvaluation(null)}>
          <section
            className="math-modal"
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="math-evaluation-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="math-panel-title">
              <BookOpen size={20} />
              <h2 id="math-evaluation-title">{t('这道题如何计算', 'How this expression is evaluated')}</h2>
              <button
                ref={modalCloseRef}
                className="math-icon-button"
                onClick={() => setEvaluation(null)}
                aria-label={t('关闭解析', 'Close explanation')}
              >
                <X size={19} />
              </button>
            </div>
            <div className="math-evaluation-expression">{displayExpression(evaluation.expression)}</div>
            <MathStepExplanation key={evaluation.expression} explanation={evaluation} language={language} />
          </section>
        </div>
      )}
      {printing && worksheet && (
        <section
          className="math-print-sheet"
          style={
            { '--math-print-columns': printColumns, '--math-print-gap': `${printGap}px` } as CSSProperties
          }
        >
          <aside className="math-paper-seal" aria-hidden="true">
            {t('密封线内请勿答题', 'DO NOT WRITE INSIDE THIS LINE')}
          </aside>
          <h1>
            {paperTitle.trim() || t('四则运算练习', 'Arithmetic worksheet')}
            {printMode === 'answers' ? t(' · 答案参考卷', ' · Answer key') : ''}
          </h1>
          <div className="math-print-meta">
            <span>
              {t('班级：', 'Class: ')}
              {paperClass.trim() || '____________'}
            </span>
            <span>{t('姓名：____________', 'Name: ____________')}</span>
            <span>{t('日期：____________', 'Date: ____________')}</span>
            <span>
              {worksheet.questions.length} {t('题', 'questions')}
            </span>
          </div>
          <div className="math-print-questions">
            {worksheet.questions.map((question, index) => (
              <div key={question.id}>
                <span>
                  {index + 1}. {displayExpression(question.expression)} ={' '}
                  {printMode === 'answers' || printAnswers ? question.answer : '________'}
                </span>
              </div>
            ))}
          </div>
          <footer>
            {paperFooter.trim() && <p>{paperFooter.trim()}</p>}SE Lab · {t('复现种子', 'Seed')}:{' '}
            {worksheet.seed}
          </footer>
        </section>
      )}
    </div>
  );
}
