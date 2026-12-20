import React from 'react';
import { render, screen } from '@testing-library/react';
import { PluginType } from '@grafana/data';
import AppConfig, { AppConfigProps } from './AppConfig';
import { testIds } from 'components/testIds';

describe('Components/AppConfig', () => {
  const props = {
    plugin: {
      meta: {
        id: 'hopefulscallop852-remediator-app',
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
});
