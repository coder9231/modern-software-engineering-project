import { expect, test } from '@playwright/test';
import { solve24 } from '@se-lab/core/math';

test('answer checks, progress, command navigation and high-contrast printing', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('se-lab-contrast', 'high');
    localStorage.setItem('se-lab-motion', 'still');
    window.print = () => {};
  });
  await page.goto('/math');
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  await page.getByLabel('题目数量', { exact: true }).fill('4');
  const response = page.waitForResponse((r) => r.url().endsWith('/api/math/generate'));
  await page.getByRole('button', { name: '生成练习', exact: true }).click();
  const { questions } = await (await response).json();
  const first = page.getByLabel('第 1 题答案', { exact: true });
  const second = page.getByLabel('第 2 题答案', { exact: true });
  const progress = page.getByRole('progressbar', { name: '作答进度' });
  const question = page.locator('.math-question').first();
  await expect(progress).toHaveJSProperty('value', 0);
  await expect(progress).toHaveJSProperty('max', 4);
  await first.fill(questions[0].answer);
  await second.focus();
  await expect(question).toHaveAttribute('data-feedback', 'correct');
  await expect(progress).toHaveJSProperty('value', 1);
  await second.fill('1234567');
  await first.focus();
  await expect(page.locator('.math-question').nth(1)).toHaveAttribute('data-feedback', 'review');
  await second.fill(' ');
  await expect(progress).toHaveJSProperty('value', 1);
  await expect(question).toHaveCSS('transition-duration', '0s');
  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog', { name: '命令面板' }).getByRole('combobox');
  await search.fill('about');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/about$/);
  await page.goBack();
  await expect(first).toHaveValue(questions[0].answer);
  await expect(progress).toHaveJSProperty('value', 1);
  await page.getByRole('button', { name: '提交整卷批改', exact: true }).click();
  await expect(page.locator('.math-grade-summary')).toHaveAttribute('data-outcome', 'review');
  await expect(page.locator('.math-grade-summary')).toContainText('答对 1 / 4');
  await expect(page.locator('.math-question').nth(1).locator('.math-result-tag')).toHaveText('未作答');
  await page.getByRole('combobox', { name: '列数', exact: true }).selectOption('2');
  await page.getByRole('button', { name: '试卷 / PDF', exact: true }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.math-print-sheet')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('.math-print-sheet')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(page.locator('.math-print-questions')).toHaveCSS('grid-template-columns', /^\S+px \S+px$/);
  await expect(progress).toBeHidden();
});

test('comparison chart exposes actual version counts in a themed tooltip', async ({ page }) => {
  await page.goto('/counter');
  await expect(page.getByText('工作空间已就绪', { exact: true })).toBeAttached();
  const upload = page.getByLabel('选择代码文件', { exact: true });
  const value = page.locator('.metric-card').filter({ hasText: '代码行数' }).locator('.metric-value');
  for (const [source, lines, button] of [
    ['let a = 1;', '1行', '当前结果设为基准'],
    ['let a = 1;\nlet b = 2;', '2行', '当前结果设为新版本'],
  ]) {
    await upload.setInputFiles({ name: 'demo.js', mimeType: 'text/plain', buffer: Buffer.from(source) });
    await page.getByRole('button', { name: '开始统计', exact: true }).click();
    await expect(value).toHaveText(lines);
    await page.getByRole('button', { name: button, exact: true }).click();
  }
  await expect(value).toHaveCSS('font-variant-numeric', /tabular-nums/);
  await page.getByRole('button', { name: '生成差异报告', exact: true }).click();
  const chart = page.getByRole('figure', { name: '两次统计的行数对比' });
  const bar = chart.locator('.recharts-bar-rectangle path').first();
  const tip = chart.locator('.recharts-default-tooltip');
  for (const [background, border] of [
    ['rgb(231, 240, 255)', 'rgba(31, 81, 152, 0.12)'],
    ['rgb(227, 238, 255)', 'rgb(85, 114, 152)'],
  ]) {
    await bar.hover();
    await expect(tip).toBeVisible();
    await expect(tip).toHaveCSS('background-color', background);
    await expect(tip).toHaveCSS('border-top-color', border);
    await expect(tip).toContainText(/基准报告\s*:\s*1/);
    await expect(tip).toContainText(/新版本报告\s*:\s*2/);
    if (background === 'rgb(231, 240, 255)') {
      await page.keyboard.press('Control+k');
      const input = page.getByRole('dialog', { name: '命令面板' }).getByRole('combobox');
      await input.fill('contrast');
      await input.press('Enter');
    }
  }
});

test('24 challenge distinguishes a failed expression and a solved round', async ({ page }) => {
  await page.goto('/math');
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  await page.getByRole('button', { name: '24 点挑战', exact: true }).click();
  const puzzle = page.waitForResponse((r) => r.url().endsWith('/api/math/24'));
  await page.getByRole('button', { name: '抽取四个数字', exact: true }).click();
  const { numbers } = await (await puzzle).json();
  const field = page.locator('.math-24-form input');
  await field.fill(numbers.join('-'));
  await page.getByRole('button', { name: '验证', exact: true }).click();
  await expect(page.locator('.math-card-result.incorrect')).toContainText('再试一试');
  const solution = solve24(numbers);
  expect(solution).toBeTruthy();
  await field.fill(solution!);
  await page.getByRole('button', { name: '验证', exact: true }).click();
  await expect(page.locator('.math-card-result.correct')).toContainText('挑战成功');
});

test('dropping an OCR image selects it without starting recognition', async ({ page }) => {
  await page.goto('/math');
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  await page.getByRole('button', { name: '拍照改卷', exact: true }).click();
  const drop = page.locator('.math-ocr-drop');
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(['sample'], 'worksheet.png', { type: 'image/png' }));
    return data;
  });
  await drop.dispatchEvent('dragover', { dataTransfer: transfer });
  await expect(drop).toHaveAttribute('data-state', 'dragging');
  await drop.dispatchEvent('drop', { dataTransfer: transfer });
  await expect(drop).toHaveAttribute('data-state', 'selected');
  await expect(drop).toContainText('worksheet.png');
  await expect(page.getByRole('button', { name: '在本机识别' })).toBeEnabled();
  await transfer.dispose();
});
