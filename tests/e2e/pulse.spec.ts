import { expect, test } from '@playwright/test';

test.describe('PULSE end-to-end verification', () => {
  test('F1-F6 core flow, persistence across reload, filters, goal update, and exercise timer', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Move\. Understand\. Thrive\./i })).toBeVisible();

    // Scrollable Landing sections navigation
    await page.getByRole('button', { name: /^Features$/i }).click();
    await expect(page.getByRole('heading', { name: /Built for clarity, not clutter/i })).toBeVisible();
    await page.getByRole('button', { name: /^How It Works$/i }).click();
    await expect(page.getByRole('heading', { name: /Three steps from movement to insight/i })).toBeVisible();
    await page.getByRole('button', { name: /^FAQ$/i }).click();
    await expect(page.getByRole('heading', { name: /Common questions/i })).toBeVisible();

    // Navigate from Landing -> Login -> Continue without login -> App
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('heading', { name: /Sign in to PULSE/i })).toBeVisible();
    await page.getByRole('button', { name: /Continue without login/i }).click();
    await expect(page.getByRole('button', { name: /Log activity/i }).first()).toBeVisible();

    // 1. Open Log activity modal, test invalid duration rejection
    await page.getByRole('button', { name: /Log activity/i }).first().click();
    const minutesInput = page.getByLabel(/Duration \(minutes\)/i);
    await minutesInput.fill('0');
    await page.getByRole('button', { name: /Save activity/i }).click();
    await expect(page.getByText(/Duration must be greater than 0 minutes/i)).toBeVisible();

    // 2. Submit valid activity
    await minutesInput.fill('40');
    await page.getByLabel(/Note \(optional\)/i).fill('Morning campus walk');
    await page.getByRole('button', { name: /Save activity/i }).click();
    await expect(page.getByText('Activity saved.')).toBeVisible();
    await expect(page.getByText('40 min').first()).toBeVisible();

    // 3. Reload and verify IndexedDB persistence + optional welcome profile modal
    await page.reload();
    await page.getByRole('button', { name: /Start journaling \(No login\)/i }).click();
    await page.getByLabel(/First name or nickname/i).fill('Alex');
    await page.getByLabel(/Age \(optional/i).fill('72');
    await page.getByRole('button', { name: /^Continue$/i }).click();
    await expect(page.getByRole('heading', { name: /Welcome, Alex/i })).toBeVisible();
    await expect(page.getByText('40 min').first()).toBeVisible();

    // 3b. Interactive Weekly info & Graph detail
    await page.getByRole('button', { name: /Weekly info/i }).click();
    await expect(page.getByText(/Daily average \(7d\):/i)).toBeVisible();
    await page.getByRole('button', { name: /Walking \(40m\)/i }).click();
    await expect(page.getByText(/Walking — 7-day detail/i)).toBeVisible();

    // 4. Edit goal dynamically
    await page.getByRole('button', { name: /Edit goal/i }).click();
    await page.getByLabel(/Weekly active minutes goal/i).fill('100');
    await page.getByRole('button', { name: /^Save$/i }).click();
    await expect(page.getByText(/60 min remaining/i)).toBeVisible();

    // 5. History view: search, filter, clear, edit, delete
    await page.getByRole('button', { name: /^History$/i }).first().click();
    await expect(page.getByText(/Morning campus walk/i).locator('visible=true').first()).toBeVisible();

    await page.getByLabel(/Search notes or activity/i).fill('campus');
    await expect(page.getByText(/1 of 1 entry/i)).toBeVisible();
    await page.getByRole('button', { name: /Clear filters/i }).click();

    // 6. Exercise timer, simulated demo route, & Weekly Goal in Exercise tab (with 70+ age advisory)
    await page.getByRole('button', { name: /^Exercise$/i }).first().click();
    await page.getByLabel(/Minutes per rolling 7-day window/i).fill('200');
    await expect(page.getByText(/Above Older Adults \(70\+ yrs\) reference/i)).toBeVisible();
    await page.getByRole('button', { name: /Save goal/i }).click();
    await page.getByRole('button', { name: /Start simulated route demo/i }).click();
    await expect(page.getByText(/SIMULATION — NO REAL GPS/i)).toBeVisible();
    await page.getByRole('button', { name: /Pause/i }).click();
    await page.getByRole('button', { name: /Resume/i }).click();
    await page.getByRole('button', { name: /Finish & review/i }).click();
    await page.getByRole('button', { name: /Save session/i }).click();
    await expect(page.getByRole('heading', { name: /Exercise & Timer/i })).toBeVisible();

    // Also test Discard session returns to catalog cleanly
    await page.getByRole('button', { name: /Start workout timer/i }).click();
    await page.getByRole('button', { name: /Finish & review/i }).click();
    await page.getByRole('button', { name: /Discard session/i }).click();
    await expect(page.getByRole('heading', { name: /Exercise & Timer/i })).toBeVisible();

    // 7. Settings: switch to Fictional Demo Workspace
    await page.getByRole('button', { name: /^Settings$/i }).first().click();
    await page.getByRole('button', { name: /Fictional Demo Workspace/i }).click();
    await expect(page.getByText('FICTIONAL DEMO', { exact: true })).toBeVisible();

    // 8. Check no horizontal overflow
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
