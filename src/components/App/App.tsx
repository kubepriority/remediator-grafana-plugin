import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppRootProps } from '@grafana/data';
import { ROUTES } from '../../constants';
const Overview = React.lazy(() => import('../../pages/Overview'));
const Incidents = React.lazy(() => import('../../pages/Incidents'));
const Approvals = React.lazy(() => import('../../pages/Approvals'));

function App(_props: AppRootProps) {
  return (
    <Routes>
      <Route path={ROUTES.Incidents} element={<Incidents />} />
      <Route path={ROUTES.Approvals} element={<Approvals />} />
      <Route path="*" element={<Overview />} />
    </Routes>
  );
}

export default App;
