import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

mkdirSync('docs/screenshots', { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

// 1. Landing Hero (Light / Warm Paper)
await page.goto('http://127.0.0.1:5176/', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: 'docs/screenshots/landing-hero.png' });

// 2. Enter Demo Workspace -> Dashboard (Light)
await page.getByRole('button', { name: /Demo Workspace/i }).click();
await page.waitForTimeout(900);
await page.screenshot({ path: 'docs/screenshots/dashboard-light.png' });

// 3. Switch to Dark Theme -> Dashboard (Dark)
await page.getByRole('button', { name: /Theme:/i }).click();
await page.getByRole('button', { name: /Theme:/i }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: 'docs/screenshots/dashboard-dark.png' });

// 4. Open Cinematic Replay
await page.getByRole('button', { name: /Replay route/i }).first().click();
await page.waitForTimeout(1000);
await page.screenshot({ path: 'docs/screenshots/cinematic-replay.png' });
await page.getByRole('button', { name: /Close dialog/i }).click();
await page.waitForTimeout(300);

// 5. Open PULSE Wrapped
await page.getByRole('button', { name: /PULSE Wrapped/i }).first().click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'docs/screenshots/pulse-wrapped.png' });

// 6. Mobile Home (Dark)
const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mPage = await mobileCtx.newPage();
await mPage.goto('http://127.0.0.1:5176/', { waitUntil: 'networkidle' });
await mPage.getByRole('button', { name: /Demo Workspace/i }).click();
await mPage.waitForTimeout(800);
await mPage.screenshot({ path: 'docs/screenshots/mobile-home.png' });

await browser.close();
console.log('Captured all 6 screenshots successfully.');
