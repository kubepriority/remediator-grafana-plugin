import React from 'react';
import { AppRootProps } from '@grafana/data';
import { PLUGIN_BASE_URL, ROUTES } from '../../constants';
import { useLocation } from '../../hooks/useLocation';
const Overview = React.lazy(() => import('../../pages/Overview'));
const Incidents = React.lazy(() => import('../../pages/Incidents'));
const Approvals = React.lazy(() => import('../../pages/Approvals'));

function App(_props: AppRootProps) {
  switch (
    useLocation()
      .pathname.slice(PLUGIN_BASE_URL.length)
      .replace(/^\/|\/$/g, '')
  ) {
    case ROUTES.Incidents:
      return <Incidents />;
    case ROUTES.Approvals:
      return <Approvals />;
    default:
      return <Overview />;
  }
}

export default App;
