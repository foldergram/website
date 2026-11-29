import { test, expect } from '@playwright/test';

const site = 'http://127.0.0.1:4333/';

test('Immich integration is prominent, responsive and usable without JavaScript', async ({ browser, request }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
    const logo = await request.get(site + 'immich-logo.svg');
    expect(logo.ok()).toBe(true);
    expect(logo.headers()['content-type']).toContain('image/svg+xml');
    for (const width of [1440, 1024, 768, 740, 560, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(site, { waitUntil: 'domcontentloaded' });
      const section = page.getByRole('region', { name: /Already using Immich/ });
      await expect(section).toBeVisible();
      await expect(page.locator('.hero').getByRole('link', { name: 'Immich library' })).toHaveAttribute('href', '#immich');
      await expect(section.getByRole('link', { name: 'Connect Immich' })).toHaveAttribute('href', 'https://docs.foldergram.app/immich');
      await expect(section.getByRole('link', { name: 'Try Live Demo' })).toHaveAttribute('href', 'https://demo.foldergram.app/');
      await expect(section.locator('.immich-panel,.immich-benefits,article')).toHaveCount(0);
      await expect(section.locator('.immich-logos img').nth(1)).toHaveAttribute('src', '/foldergram-app.svg');
      await expect(section).toContainText('No migration or re-uploading required.');
      await expect(section).toContainText('The integration is read-only');
      await section.locator('.immich-logos img').first().scrollIntoViewIfNeeded();
      expect(await section.locator('.immich-logos img').evaluateAll(async imgs => Promise.all(imgs.map(async el => {
        const img = el as HTMLImageElement;
        await img.decode();
        return img.naturalWidth > 0;
      })))).toEqual([true, true]);
      for (const theme of ['dark', 'light']) {
        await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
        const layout = await section.evaluate(el => ({
          between: document.querySelector('#features')!.nextElementSibling === el && el.nextElementSibling === document.querySelector('#why'),
          overflow: document.documentElement.scrollWidth > innerWidth,
          overflowing: Array.from(el.querySelectorAll('.immich-copy,.immich-visual,.immich-logos,.cta-row,.btn')).filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.textContent?.trim()),
        }));
        expect(layout, `${width}px ${theme}`).toEqual({between:true,overflow:false,overflowing:[]});
      }
    }
  } finally { await context.close(); }
});

test('hero Immich link jumps to the new section and FAQ answers compatibility questions', async ({ page }) => {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(site, { waitUntil: 'domcontentloaded' });
  await page.locator('.hero-immich-link').click();
  await expect(page).toHaveURL(/#immich$/);
  await expect(page.locator('#immich-heading')).toBeVisible();
  const faq = page.locator('#faq details').filter({hasText: 'Can I use Foldergram with my existing Immich library?'});
  await faq.locator('summary').click();
  await expect(faq.locator('.faq-answer')).toBeVisible();
  await expect(faq.locator('.faq-answer')).toContainText('not an Immich theme or replacement');
});
