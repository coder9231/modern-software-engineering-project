import { expect, test, type Page } from '@playwright/test';

async function openExercise(page: Page, name: string) {
  await page.goto('/math');
  const navigation = page.getByRole('navigation', { name: '四则运算功能' });
  const entry = navigation.getByRole('button', { name, exact: true });
  await entry.click();
  await expect(entry).toHaveAttribute('aria-current', 'page');
}

test('keep mean practice with custom samples and exact fraction grading', async ({ page }) => {
  await openExercise(page, '平均数练习');
  await expect(page.getByLabel('中位数', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('众数', { exact: true })).toHaveCount(0);
  const mean = page.getByLabel('平均数', { exact: true });
  const check = page.getByRole('button', { name: '批改平均数', exact: true });
  const result = page.getByRole('heading', { name: '平均数解析', exact: true });

  await mean.fill('20/2');
  await check.click();
  await expect(result).toBeVisible();
  await expect(page.getByText('回答正确', { exact: true })).toBeVisible();
  await page.getByText('自定义数据', { exact: true }).click();
  const sample = page.locator('#stats-sample');
  const useSample = page.getByRole('button', { name: '用这组数据出题', exact: true });
  await sample.fill('1 1000');
  await useSample.click();
  await expect(page.getByRole('alert').filter({ hasText: '请检查数据' })).toBeVisible();
  await sample.fill('1，2，5');
  await useSample.click();
  await expect(result).toBeHidden();
  await mean.fill('2.67');
  await check.click();
  await expect(page.getByText('需要订正', { exact: true })).toBeVisible();
  await mean.fill('16/6');
  await check.click();
  await expect(page.getByText('回答正确', { exact: true })).toBeVisible();
  await expect(page.getByText('8 ÷ 3 = 8/3', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '随机出题', exact: true }).click();
  await expect(mean).toHaveValue('');
  await expect(result).toBeHidden();
});

test('compare negative integers and exact fractions, then reset the exercise', async ({ page }) => {
  await openExercise(page, '比较大小');
  await expect(page.getByRole('heading', { name: '比较大小练习', exact: true })).toBeVisible();
  const questions = page.locator('.math-comparison-question');
  const integer = questions.nth(0);
  const fractions = questions.nth(1);
  const mixed = questions.nth(2);
  const check = page.getByRole('button', { name: '批改比较题', exact: true });
  const score = page.getByRole('status').filter({ hasText: '答对' });

  await expect(questions).toHaveCount(3);
  await check.click();
  await expect(score).toHaveCount(0);
  await integer.getByText('<', { exact: true }).click();
  await fractions.getByText('=', { exact: true }).click();
  const equal = mixed.getByRole('radio', { name: '等于', exact: true });
  await equal.focus();
  await page.keyboard.press('Space');
  await expect(equal).toBeChecked();
  await check.click();
  await expect(score).toHaveText('答对 2 / 3');
  await expect(integer).toContainText('-7 < -3');
  await expect(fractions).toContainText('需订正');
  await expect(fractions).toContainText('10/15 > 9/15');
  await expect(mixed).toContainText('0.5 = 1/2');

  await fractions.getByText('>', { exact: true }).click();
  await expect(score).toHaveCount(0);
  await check.click();
  await expect(score).toHaveText('答对 3 / 3');
  await page.getByRole('button', { name: '随机出题', exact: true }).click();
  await expect(questions).toHaveCount(3);
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(score).toHaveCount(0);
});
