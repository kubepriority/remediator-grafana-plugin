import { test, expect } from './fixtures';
import { ROUTES } from '../src/constants';

for (const [route, id] of [
  [ROUTES.Overview, 'data-testid pg-overview'],
  [ROUTES.Incidents, 'data-testid pg-incidents'],
  [ROUTES.Approvals, 'data-testid pg-approvals'],
]) {
  test(`pagina ${route} renderiza`, async ({ gotoPage, page }) => {
    await gotoPage(`/${route}`);
    await expect(page.getByTestId(id)).toBeVisible();
  });
}
