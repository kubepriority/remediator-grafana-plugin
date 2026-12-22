import React from 'react';
import { of, throwError } from 'rxjs';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PluginType } from '@grafana/data';
import AppConfig, { AppConfigProps } from './AppConfig';
import { testIds } from 'components/testIds';

const fetch = jest.fn();
jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  getBackendSrv: () => ({ fetch }),
}));

describe('Components/AppConfig', () => {
  const props = {
    plugin: {
      meta: {
        id: 'kubepriority-remediator-app',
        name: 'Remediator',
        type: PluginType.app,
        enabled: false,
        jsonData: {},
      },
    },
    query: {},
  } as unknown as AppConfigProps;

  test('mostra URL, token, tenant e salvar desabilitado sem dados', () => {
    // @ts-ignore - addConfigPage e setChannelSupport nao sao necessarios aqui
    render(<AppConfig plugin={props.plugin} query={props.query} />);
    expect(screen.getByRole('group', { name: /conexao com o remediator/i })).toBeInTheDocument();
    expect(screen.getByTestId(testIds.appConfig.url)).toBeInTheDocument();
    expect(screen.getByTestId(testIds.appConfig.apiToken)).toBeInTheDocument();
    expect(screen.getByTestId(testIds.appConfig.tenant)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /salvar e habilitar/i })).toBeDisabled();
  });

  test('token ja configurado nao e exigido de novo', () => {
    const meta = {
      ...props.plugin.meta,
      enabled: true,
      jsonData: { url: 'https://r.example' },
      secureJsonFields: { apiToken: true },
    };
    // @ts-ignore
    render(<AppConfig plugin={{ meta }} query={props.query} />);
    expect(screen.getByRole('button', { name: /^salvar$/i })).toBeEnabled();
  });

  const created = {
    name: 'Remediator',
    type: 'kubepriority-remediator-datasource',
    uid: 'remediator',
    access: 'proxy',
  };
  const save = (existing: Array<{ type: string }>, create = of({ data: {} })) => {
    fetch.mockReset();
    fetch.mockImplementation(({ url, method }) =>
      url !== '/api/datasources' ? of({ data: {} }) : method === 'POST' ? create : of({ data: existing })
    );
    const meta = {
      ...props.plugin.meta,
      enabled: true,
      jsonData: { url: 'https://r.example' },
      secureJsonFields: { apiToken: true },
    };
    // @ts-ignore
    render(<AppConfig plugin={{ meta }} query={props.query} />);
    fireEvent.click(screen.getByRole('button', { name: /^salvar$/i }));
  };
  const posts = () =>
    fetch.mock.calls.map(([r]) => r).filter((r) => r.url === '/api/datasources' && r.method === 'POST');

  test('salvar cria o data source quando nao existe', async () => {
    save([{ type: 'prometheus' }]);
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0].data).toEqual(created);
  });

  test('salvar nao duplica data source existente', async () => {
    save([{ type: 'kubepriority-remediator-datasource' }]);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(posts()).toHaveLength(0);
  });

  test('falha ao criar o data source aparece na tela', async () => {
    save(
      [],
      throwError(() => ({ status: 409, data: { message: 'nome em uso' } }))
    );
    expect(await screen.findByText(/nome em uso/)).toBeInTheDocument();
  });
});
