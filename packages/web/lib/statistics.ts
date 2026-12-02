import { evaluateExpression } from '@se-lab/core/math';

export function parseSample(text: string): number[] | null {
  const parts = text.trim().split(/[\s,，、]+/u);
  if (parts.length < 2 || parts.length > 20 || !parts.every((part) => /^-?\d{1,3}$/u.test(part))) return null;
  return parts.map(Number);
}

export function summarize(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((a, b) => a + b, 0);
  const middle = Math.floor(sorted.length / 2);
  const center = sorted.length % 2 ? [sorted[middle]] : sorted.slice(middle - 1, middle + 1);
  const frequencies = new Map<number, number>();
  for (const value of sorted) frequencies.set(value, (frequencies.get(value) ?? 0) + 1);
  const peak = Math.max(...frequencies.values());
  const modes = [...frequencies].filter(([, count]) => count === peak && count > 1).map(([value]) => value);
  return {
    sorted,
    sum,
    center,
    frequencies,
    modes,
    mean: evaluateExpression(`${sum}/${values.length}`).answer,
    median: evaluateExpression(`${center.reduce((a, b) => a + b, 0)}/${center.length}`).answer,
  };
}

function exactAnswer(input: string) {
  const text = input.trim();
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:\s*\/\s*[+-]?\d+)?$/u.test(text)) return null;
  try {
    return evaluateExpression(text).answer;
  } catch {
    return null;
  }
}

export function gradeStatistics(
  answers: { mean: string; median: string; mode: string },
  stats: ReturnType<typeof summarize>,
) {
  const text = answers.mode.trim();
  const tokens = text.split(/[\s,，、]+/u).map(exactAnswer);
  const modeCorrect = stats.modes.length
    ? tokens.length === stats.modes.length && stats.modes.every((value) => tokens.includes(String(value)))
    : /^(?:无|无众数|none|no mode)$/iu.test(text);
  return {
    mean: exactAnswer(answers.mean) === stats.mean,
    median: exactAnswer(answers.median) === stats.median,
    mode: Boolean(modeCorrect),
  };
}

export function randomSample() {
  const count = 5 + Math.floor(Math.random() * 4);
  return Array.from({ length: count }, () => 1 + Math.floor(Math.random() * 10));
}
