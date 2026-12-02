import { test, expect } from '@playwright/test';

test('reveal arithmetic steps with keyboard access', async ({ page }, testInfo) => {
  await page.goto('/math');
  await expect(page.locator('html')).toHaveAttribute('data-motion', /still|full/);
  const generated = page.waitForResponse((response) => response.url().endsWith('/api/math/generate'));
  await page.getByRole('button', { name: '生成练习', exact: true }).click();
  const worksheet = await (await generated).json();
  await page.locator('.math-question').first().getByRole('button', { name: '解析', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '这道题如何计算', exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.math-step-answer')).toHaveCount(0);
  const close = dialog.getByRole('button', { name: '关闭解析', exact: true });
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: '提示下一步', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog.locator('.math-step-hint')).toBeVisible();
  await expect(dialog.locator('.math-step-answer')).toHaveCount(0);
  await dialog.getByRole('button', { name: '显示这一步', exact: true }).click();
  await expect(dialog.locator('.math-calculation-steps li')).toHaveCount(1);
  await dialog.getByRole('button', { name: '显示全部步骤', exact: true }).click();
  await expect(dialog.locator('.math-step-answer')).toHaveText(`最终结果：${worksheet.questions[0].answer}`);
  await dialog.getByRole('button', { name: '重新提示', exact: true }).click();
  await expect(dialog.locator('.math-calculation-steps li')).toHaveCount(0);
  await expect(dialog.locator('.math-step-answer')).toHaveCount(0);
  await dialog.getByRole('button', { name: '显示全部步骤', exact: true }).click();
  await dialog.screenshot({ path: testInfo.outputPath('math-explanation.png') });
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
  expect(box!.height).toBeLessThanOrEqual(viewport.height);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(
    page.locator('.math-question').first().getByRole('button', { name: '解析', exact: true }),
  ).toBeFocused();
});
