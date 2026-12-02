import { expect, test, type Page } from '@playwright/test';

async function followSidebar(page: Page, path: string) {
  const menu = page.getByRole('button', { name: '打开导航', exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.locator(`.sidebar .nav-item[href="${path}"]`).click();
}

async function expectWorkspace(page: Page, path: string) {
  await expect(page).toHaveURL(new RegExp(path + '/?$'));
  await expect(page.locator('.sidebar .nav-item.active[aria-current="page"]')).toHaveAttribute('href', path);
  await expect(page.locator('.workspace')).toBeVisible();
  await expect(page.locator('.space-shell')).toHaveCSS('background-color', 'rgb(244, 248, 255)');
  await expect(page.locator('.sidebar')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'still');
}

test('all destinations support direct entry, reload, sidebar history and shared preferences', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', /still|full/);
  const settings = page.locator('.platform-preferences summary');
  await settings.click();
  await page.getByRole('button', { name: '高对比度：关' }).click();
  const motion = page.getByRole('button', { name: /^静态画面/ });
  if ((await motion.getAttribute('aria-pressed')) === 'false') await motion.click();
  await settings.click();

  for (const path of ['/counter', '/math', '/practice', '/profile', '/about']) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expectWorkspace(page, path);
    await page.reload();
    await expectWorkspace(page, path);
  }

  await followSidebar(page, '/profile');
  await expectWorkspace(page, '/profile');
  await page.goBack();
  await expectWorkspace(page, '/about');
  await page.goForward();
  await expectWorkspace(page, '/profile');
  await followSidebar(page, '/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.space-hub')).toHaveAttribute('data-motion', 'off');
  await expect(page.locator('.space-shell')).toHaveCSS('background-color', 'rgb(16, 12, 20)');
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  await expect(page.locator('.sidebar')).toHaveCount(0);

  await page.goto('/#practice');
  await expectWorkspace(page, '/practice');
});

test('math draft survives a workspace round trip and prints a white two-column sheet', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {};
  });
  await page.goto('/math');
  await expect(page.locator('html')).toHaveAttribute('data-motion', /still|full/);
  await page.getByLabel('题目数量', { exact: true }).fill('4');
  await page.getByRole('button', { name: '生成练习', exact: true }).click();
  const first = page.getByLabel('第 1 题答案', { exact: true });
  await first.fill('42');
  await followSidebar(page, '/about');
  await expect(page.locator('.math-workspace')).toHaveCount(0);
  await page.goBack();
  await expect(first).toHaveValue('42');
  await expect(page.getByRole('progressbar', { name: '作答进度' })).toHaveJSProperty('value', 1);
  await expect(page.locator('.math-question')).toHaveCount(4);

  await page.getByRole('combobox', { name: '列数', exact: true }).selectOption('2');
  await page.getByRole('button', { name: '试卷 / PDF', exact: true }).click();
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: '命令面板' });
  await expect(palette).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.command-dialog')).toBeHidden();
  const paper = page.locator('.math-print-sheet');
  await expect(paper).toBeVisible();
  await expect(paper).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(paper).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(page.locator('.math-print-questions')).toHaveCSS('grid-template-columns', /^\S+px \S+px$/);
  await expect(page.locator('.sidebar')).toBeHidden();
  await expect(page.locator('.planet-arrival')).toBeHidden();
});

test('command palette filters workspace metadata, restores focus and navigates from both shells', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/math');
  await expect(page.locator('html')).toHaveAttribute('data-motion', /still|full/);
  const count = page.getByLabel('题目数量', { exact: true });
  await expect(page.locator('.workspace')).not.toHaveAttribute('inert', '');
  await count.click();
  await expect(count).toBeFocused();
  await page.keyboard.press('Control+k');
  const panel = page.getByRole('dialog', { name: '命令面板' });
  const input = panel.getByRole('combobox');
  await expect(input).toBeFocused();
  await input.fill('no-matching-destination');
  await expect(panel.getByText('没有匹配的命令')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(count).toBeFocused();

  const trigger = page.getByRole('button', { name: '搜索 / 切换' });
  await expect(trigger).toHaveCount(0);
  await expect(page.getByRole('link', { name: '项目代码仓库' })).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await input.fill('TOOLS');
  await expect(panel.getByRole('option')).toHaveCount(2);
  await input.press('ArrowDown');
  await expect(panel.getByRole('option', { name: /四则运算/ })).toHaveAttribute('aria-selected', 'true');
  await input.press('ArrowUp');
  await input.press('Enter');
  await expect(page).toHaveURL(/\/counter$/);
  await expect(page.locator('.sidebar .nav-item.active')).toHaveAttribute('href', '/counter');
  await expect(page.locator('main.workspace')).toBeFocused();
  await followSidebar(page, '/practice');
  await expect(page).toHaveURL(/\/practice$/);
  await page.keyboard.press('Meta+k');
  await input.fill('home');
  await input.press('Enter');
  await expect(page).toHaveURL(/\/$/);
  const topbar = page.locator('.topbar');
  await expect(topbar.locator('a[href="/counter"], a[href="/math"]')).toHaveCount(0);
  await expect(trigger).toHaveCount(0);
  await expect(topbar.locator('.platform-preferences summary')).toBeVisible();
  const github = topbar.getByRole('link', { name: 'GitHub 项目仓库' });
  await expect(github.locator('img')).toHaveJSProperty('naturalWidth', 32);
  await page.context().route('https://github.com/**', (route) => route.fulfill({ body: 'repo' }));
  const popupPromise = page.waitForEvent('popup');
  await github.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL('https://github.com/coder9231/modern-software-engineering-project');
  await popup.close();
  await page.bringToFront();
  await page.keyboard.press('Control+k');
  await input.fill('创作者档案');
  await expect(panel.getByRole('option')).toHaveCount(1);
  await input.press('Enter');
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.locator('main.workspace')).toBeFocused();
});

test('palette actions share the display preferences and replay the intro', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('se-lab-motion', 'full'));
  await page.goto('/about');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
  const settings = page.locator('.platform-preferences summary');
  await settings.focus();
  const panel = page.getByRole('dialog', { name: '命令面板' });
  const input = panel.getByRole('combobox');
  for (const [keyword, attribute, value] of [
    ['contrast', 'data-contrast', 'high'],
    ['still', 'data-motion', 'still'],
  ]) {
    await page.keyboard.press('Control+k');
    await input.fill(keyword);
    await input.press('Enter');
    await expect(page.locator('html')).toHaveAttribute(attribute, value);
    await expect(settings).toBeFocused();
  }
  await settings.click();
  await expect(page.getByRole('button', { name: '高对比度：开' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '静态画面：开' })).toHaveAttribute('aria-pressed', 'true');
  await settings.click();
  await page.context().route('https://github.com/**', (route) => route.fulfill({ body: 'repo' }));
  await page.keyboard.press('Control+k');
  await input.fill('github');
  const popupPromise = page.waitForEvent('popup');
  await input.press('Enter');
  const popup = await popupPromise;
  await expect(popup).toHaveURL('https://github.com/coder9231/modern-software-engineering-project');
  await popup.close();
  await page.bringToFront();
  await page.keyboard.press('Control+k');
  await input.fill('replay');
  await input.press('Enter');
  await expect(page.locator('dialog.cinematic-intro')).toBeVisible();
  await expect(page.locator('dialog.cinematic-intro')).toHaveAttribute('data-static', 'true');
  await expect(panel).toBeHidden();
});

test('the last visited workspace is a one-click destination on a fresh star map', async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', /still|full/);
  await expect(page.getByRole('link', { name: /^继续上次/ })).toHaveCount(0);
  await page.goto('/counter');
  await followSidebar(page, '/math');
  await expect(page.locator('.sidebar .nav-item.active')).toHaveAttribute('href', '/math');
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('se-lab-last-workspace') ?? 'null')))
    .toEqual({ path: '/math', name: '四则运算' });
  const fresh = await context.newPage();
  await fresh.emulateMedia({ reducedMotion: 'no-preference' });
  await fresh.goto('/');
  const resume = fresh.getByRole('link', { name: '继续上次：四则运算' });
  await expect(resume).toHaveAttribute('href', '/math');
  await expect(fresh.locator('.cinematic-intro')).toHaveCount(0);
  await resume.click();
  await expect(fresh).toHaveURL(/\/math$/);
  await fresh.goto('/#about');
  await expect(fresh).toHaveURL(/\/about$/);
});

test('invalid history and blocked storage leave navigation usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem(
      'se-lab-last-workspace',
      JSON.stringify({ path: '//example.invalid', name: 'invalid' }),
    ),
  );
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', /still|full/);
  await expect(page.getByRole('link', { name: /^继续上次/ })).toHaveCount(0);
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    }),
  );
  await page.goto('/practice');
  await followSidebar(page, '/');
  const resume = page.getByRole('link', { name: '继续上次：工程实践' });
  await resume.click();
  await expect(page).toHaveURL(/\/practice$/);
});
