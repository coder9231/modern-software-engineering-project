import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const sourceFile = {
  name: 'lesson.go',
  mimeType: 'text/plain',
  buffer: Buffer.from('// lesson\npackage main\n\nfunc main() {}\n'),
};

async function openCounter(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('se-lab-cinematic-intro-v3', 'seen'));
  await page.goto('/counter');
  await expect(page.getByRole('heading', { name: '代码统计', exact: true })).toBeVisible();
  await expect(page.getByText('工作空间已就绪', { exact: true })).toBeAttached({ timeout: 30000 });
}

async function expectViewportFit(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const clippedSteps = await page
    .locator('.counter-flow strong')
    .evaluateAll((steps) =>
      steps.filter((step) => step.scrollWidth > step.clientWidth + 1).map((step) => step.textContent),
    );
  expect(clippedSteps).toEqual([]);
}

test('counter explains the workflow, groups navigation and brings the example forward', async ({
  page,
}, testInfo) => {
  await openCounter(page);
  const sidebar = page.locator('#workspace-navigation');
  const mobileMenu = page.getByRole('button', { name: '打开导航', exact: true });
  if (await mobileMenu.isVisible()) await mobileMenu.click();
  const tools = sidebar.getByRole('group', { name: /^工具/ });
  const records = sidebar.getByRole('group', { name: /^记录/ });
  await expect(tools.getByRole('link')).toHaveCount(2);
  await expect(records.getByRole('link')).toHaveCount(3);
  await expect(tools.getByRole('link', { name: /^代码统计/ })).toHaveAttribute('aria-current', 'page');
  for (const item of await sidebar.locator('nav a').all()) {
    await expect(item).toBeInViewport({ ratio: 1 });
  }
  if ((page.viewportSize()?.width ?? 1000) <= 660)
    await tools.getByRole('link', { name: /^代码统计/ }).click();
  await expect(page.locator('.sidebar-project')).toHaveCount(0);
  await expect(page.locator('.breadcrumb')).toHaveCount(0);
  await expect(page.locator('.planet-arrival > div > strong')).toHaveText('数据工作台');
  await expect(page.locator('.counter-empty-story')).toContainText('让想法，逐步成形。');
  await expect(page.locator('.counter-heading p')).toContainText('代码行数与语言分布');
  await expect(page.locator('.upload-note strong')).toContainText('不保存源码');
  await expect(page.locator('.counter-flow li')).toHaveCount(3);
  await expect(page.locator('.counter-flow li').nth(0)).toHaveAttribute('aria-current', 'step');
  const source = page.locator('.source-panel');
  const demo = source.getByRole('button', { name: '体验示例项目', exact: true });
  const drop = page.getByRole('group', { name: '代码文件拖放区', exact: true });
  const originalBorder = await drop.evaluate((element) => getComputedStyle(element).borderColor);
  const dragData = await page.evaluateHandle(() => new DataTransfer());
  await drop.dispatchEvent('dragover', { dataTransfer: dragData });
  await expect(drop).toHaveClass(/dragging/);
  await expect
    .poll(() => drop.evaluate((element) => getComputedStyle(element).borderColor))
    .not.toBe(originalBorder);
  await drop.dispatchEvent('dragleave', { dataTransfer: dragData, relatedTarget: null });
  await expect(drop).not.toHaveClass(/dragging/);
  await dragData.dispose();
  const primary = source.getByRole('button', { name: '选择文件夹', exact: true });
  const secondary = source.getByRole('button', { name: '选择文件', exact: true });
  expect(await primary.evaluate((button) => getComputedStyle(button).backgroundColor)).not.toBe(
    await secondary.evaluate((button) => getComputedStyle(button).backgroundColor),
  );
  await expectViewportFit(page);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  if ((page.viewportSize()?.width ?? 0) > 660) {
    const demoBounds = await demo.boundingBox();
    expect(demoBounds!.y).toBeGreaterThanOrEqual(0);
    expect(demoBounds!.y + demoBounds!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  } else {
    const originalViewport = page.viewportSize()!;
    await page.setViewportSize({ width: 380, height: originalViewport.height });
    await expectViewportFit(page);
    await page.setViewportSize(originalViewport);
  }
  await mkdir('reports', { recursive: true });
  const size = testInfo.project.name === 'mobile' ? 'mobile' : 'desktop';
  await page.screenshot({ path: `reports/counter-ui-${size}.png`, fullPage: true });
  await page.screenshot({ path: `reports/counter-ui-viewport-${size}.png` });
  await expect(demo).toBeVisible();
  const dropBounds = await page.locator('.drop-zone').boundingBox();
  const demoBounds = await demo.boundingBox();
  expect(demoBounds!.y).toBeGreaterThanOrEqual(dropBounds!.y + dropBounds!.height);
  await demo.click();
  await expect(page.locator('.demo-tag')).toHaveText('示例数据');
  await expect(page.locator('.counter-flow li[data-state="complete"]')).toHaveCount(3);
  await expect(page.locator('.counter-next-step')).toContainText('报告已就绪');
  await expectViewportFit(page);
});

test('counter shows configuration, progress and cancellation without losing the selected source', async ({
  page,
}, testInfo) => {
  await openCounter(page);
  await page.getByLabel('选择代码文件', { exact: true }).setInputFiles(sourceFile);
  const steps = page.locator('.counter-flow li');
  await expect(steps.nth(0)).toHaveAttribute('data-state', 'complete');
  await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step');
  const advanced = page.locator('.advanced-options');
  await advanced.locator('summary').click();
  await expect(advanced).toHaveAttribute('open', '');
  await expect(page.getByLabel('自定义排除规则', { exact: true })).toBeVisible();
  await page.getByLabel('统计语言', { exact: true }).selectOption('Go');
  await advanced.locator('summary').click();
  await expect(advanced).not.toHaveAttribute('open', '');

  let releaseRequest!: () => void;
  let finishRoute!: () => void;
  const hold = new Promise<void>((resolve) => (releaseRequest = resolve));
  const routeFinished = new Promise<void>((resolve) => (finishRoute = resolve));
  await page.route('**/api/code-count', async (route) => {
    await hold;
    try {
      await route.continue();
    } catch {
      // The client deliberately aborts this request before it can continue.
    } finally {
      finishRoute();
    }
  });
  const started = page.waitForRequest((request) => request.url().endsWith('/api/code-count'));
  await page.getByRole('button', { name: '开始统计', exact: true }).click();
  await started;
  const progress = page.getByRole('progressbar', { name: '代码统计进度', exact: true });
  await expect(progress).toBeVisible();
  await expect(progress).toHaveAttribute('aria-valuenow', '0');
  await expect(progress).toHaveAttribute('aria-valuemax', '1');
  await expect(steps.nth(2)).toHaveAttribute('aria-current', 'step');
  await page.getByRole('button', { name: '取消统计', exact: true }).click();
  await expect(page.getByRole('button', { name: '开始统计', exact: true })).toBeEnabled();
  await expect(page.locator('.notice-message')).toContainText('统计已取消');
  await expect(page.locator('.drop-zone')).toContainText('lesson.go');
  releaseRequest();
  await routeFinished;
  await page.unroute('**/api/code-count');
  await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step');
  await page.getByRole('button', { name: '开始统计', exact: true }).click();
  await expect(
    page.locator('.metric-card').filter({ hasText: '代码行数' }).locator('.metric-value'),
  ).toHaveText('2行');
  await expect(page.locator('.counter-flow li[data-state="complete"]')).toHaveCount(3);
  await expectViewportFit(page);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const size = testInfo.project.name === 'mobile' ? 'mobile' : 'desktop';
  await page.screenshot({ path: `reports/counter-ui-result-${size}.png`, fullPage: true });
});

test('display controls stay compact and replay is available from the settings menu', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCounter(page);
  await expect(page.locator('.upload-symbol')).toHaveCSS('animation-name', 'none');
  const settings = page.locator('.platform-preferences summary');
  const details = page.locator('.platform-preferences details');
  await expect(settings).toHaveAccessibleName('显示设置');
  await expect(settings).toHaveText('');
  await expect(page.locator('.topbar .intro-replay-button')).toHaveCount(0);
  await settings.focus();
  await settings.press('Enter');
  await expect(details).toHaveAttribute('open', '');
  await page.getByRole('button', { name: /^高对比度/ }).focus();
  await page.keyboard.press('Escape');
  await expect(details).not.toHaveAttribute('open', '');
  await expect(settings).toBeFocused();
  await settings.click();
  await page.getByRole('heading', { name: '代码统计', exact: true }).click();
  await expect(details).not.toHaveAttribute('open', '');
  await settings.click();
  await page.getByRole('button', { name: '重播开场', exact: true }).click();
  const intro = page.locator('dialog.cinematic-intro');
  await expect(intro).toBeVisible();
  await expect(details).not.toHaveAttribute('open', '');
  await intro.getByRole('button', { name: '进入工作空间', exact: true }).click();
  await expect(intro).not.toBeVisible();
  await expect(settings).toBeFocused();
  await settings.click();
  await page.getByRole('button', { name: /^静态画面/ }).click();
  await expect(details).toHaveAttribute('open', '');
  await expect(intro).not.toBeVisible();
});
