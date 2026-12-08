import { evaluateExpression } from '@se-lab/core/math';

export function parseSample(text: string): number[] | null {
  const parts = text.trim().split(/[\s,，、]+/u);
  if (parts.length < 2 || parts.length > 20 || !parts.every((part) => /^-?\d{1,3}$/u.test(part))) return null;
  return parts.map(Number);
}

export function calculateMean(values: number[]) {
  const sum = values.reduce((total, value) => total + value, 0);
  const mean = evaluateExpression(sum + '/' + values.length).answer;
  return { sum, mean };
}

export function isMeanAnswer(input: string, expected: string) {
  const text = input.trim().replaceAll('−', '-');
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:\s*\/\s*[+-]?\d+)?$/u.test(text)) return false;
  try {
    return evaluateExpression(text).answer === expected;
  } catch {
    return false;
  }
}

export function randomSample() {
  const count = 5 + Math.floor(Math.random() * 4);
  return Array.from({ length: count }, () => 1 + Math.floor(Math.random() * 10));
}
