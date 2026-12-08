import { evaluateExpression } from '@se-lab/core/math';

export type ComparisonPair = readonly [left: string, right: string];
export type ComparisonSign = '<' | '=' | '>';

export const comparisonExamples: readonly ComparisonPair[] = [
  ['-7', '-3'],
  ['2/3', '3/5'],
  ['0.5', '1/2'],
];

export function compareNumbers([left, right]: ComparisonPair) {
  const a = evaluateExpression(left);
  const b = evaluateExpression(right);
  const aDenominator = BigInt(a.denominator);
  const bDenominator = BigInt(b.denominator);
  const sameDenominator = aDenominator === bDenominator;
  const denominator = sameDenominator ? aDenominator : aDenominator * bDenominator;
  const leftNumerator = BigInt(a.numerator) * (denominator / aDenominator);
  const rightNumerator = BigInt(b.numerator) * (denominator / bDenominator);
  const sign: ComparisonSign =
    leftNumerator < rightNumerator ? '<' : leftNumerator > rightNumerator ? '>' : '=';
  return {
    sign,
    denominator: String(denominator),
    leftNumerator: String(leftNumerator),
    rightNumerator: String(rightNumerator),
  };
}

function randomInteger(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function generateComparisons(): ComparisonPair[] {
  const smaller = randomInteger(-12, 12);
  const larger = smaller + randomInteger(1, 9);
  const denominator = randomInteger(2, 8);
  const smallerFraction = denominator - 1 + '/' + denominator;
  const largerFraction = denominator + '/' + (denominator + 1);
  const digit = randomInteger(1, 9);
  const ascending = Math.random() < 0.5;
  const questions: ComparisonPair[] = [
    ascending ? [String(smaller), String(larger)] : [String(larger), String(smaller)],
    ascending ? [largerFraction, smallerFraction] : [smallerFraction, largerFraction],
    ['0.' + digit, digit + '/10'],
  ];
  for (let index = questions.length - 1; index > 0; index--) {
    const other = randomInteger(0, index);
    [questions[index], questions[other]] = [questions[other], questions[index]];
  }
  return questions;
}
