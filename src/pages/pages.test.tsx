import React from 'react';
import { of } from 'rxjs';
import { act, render, screen, waitFor } from '@testing-library/react';
import Overview from './Overview';
import Approvals from './Approvals';
import App from '../components/App/App';
import { AppRootProps } from '@grafana/data';
import { locationService } from '@grafana/runtime';
import { PLUGIN_BASE_URL } from '../constants';

const fetch = jest.fn();
jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  getBackendSrv: () => ({ fetch }),
  config: { bootData: { user: { orgRole: 'Viewer' } } },
  PluginPage: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const approval = {
  id: 'apr-1',
  incident_id: 'inc-1',
  cluster: 'poc',
  namespace: 'demo',
  workload: 'api',
  alert: 'Down',
  option_key: 'restart',
  summary: 'Reiniciar api',
  status: 'pending',
  created_at: '2026-12-20T10:00:00Z',
};

beforeEach(() => {
  fetch.mockReset();
  fetch.mockImplementation(({ url }: { url: string }) =>
    of({
      data: url.endsWith('/incidents/inc-9')
        ? { state: 'diagnosed', incident: { cluster: 'poc' } }
        : url.endsWith('/approvals')
          ? { approvals: [approval] }
          : {
              cluster: 'poc',
              tenant: 'acme',
              env: 'demo',
              mode: 'approval',
              version: '4.9.2',
              data: {
                at: '',
                matches: 0,
                buckets: [
                  { bucket: 0, total: 3, open: 1, verified: 2, diagnosis: 0, uncertain: 0, other: 1, cost: 0.5 },
                ],
                items: [],
              },
            },
    })
  );
});

test('visao geral consulta o backend do app e mostra totais', async () => {
  render(<Overview />);
  await waitFor(() => expect(screen.getByText(/Cluster poc/)).toBeInTheDocument());
  expect(screen.getByText('Incidentes na janela')).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    expect.objectContaining({
      url: '/api/plugins/kubepriority-remediator-app/resources/api/overview',
      params: { hours: '24' },
    })
  );
});

test('viewer ve aprovacao pendente sem botoes de decisao', async () => {
  render(<Approvals />);
  await waitFor(() => expect(screen.getByText('Reiniciar api')).toBeInTheDocument());
  expect(screen.queryByRole('button', { name: /aprovar e executar/i })).not.toBeInTheDocument();
  expect(screen.getByText(/Necessario Editor ou Admin/)).toBeInTheDocument();
});

// O jsdom nao tem ResizeObserver, usado pelo titulo do Drawer.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

test('a rota escolhe a pagina e ?id= abre e fecha o detalhe', async () => {
  locationService.push(`${PLUGIN_BASE_URL}/incidents`);
  render(
    <React.Suspense fallback="...">
      <App {...({} as AppRootProps)} />
    </React.Suspense>
  );
  expect(await screen.findByText(/investigacoes encontradas/)).toBeInTheDocument();
  act(() => locationService.partial({ id: 'inc-9' }));
  expect(await screen.findByText('inc-9')).toBeInTheDocument();
  act(() => locationService.partial({ id: null }));
  await waitFor(() => expect(screen.queryByText('inc-9')).not.toBeInTheDocument());
  act(() => locationService.push(`${PLUGIN_BASE_URL}/approvals`));
  expect(await screen.findByText('Reiniciar api')).toBeInTheDocument();
  act(() => locationService.push(PLUGIN_BASE_URL));
  expect(await screen.findByText('Incidentes na janela')).toBeInTheDocument();
});
