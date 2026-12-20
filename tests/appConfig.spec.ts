import { test, expect } from './fixtures';

test('salva URL e token do Remediator', async ({ appConfigPage, page }) => {
  await page.getByTestId('data-testid ac-url').fill('http://remediator.invalid');
  const reset = page.getByRole('button', { name: /reset/i });
  if (await reset.isVisible()) {
    await reset.click();
  }
  await page.getByTestId('data-testid ac-api-token').fill('token-de-teste');
  const saveResponse = appConfigPage.waitForSettingsResponse();
  await page.getByTestId('data-testid ac-submit-form').click();
  await expect(saveResponse).toBeOK();
});
