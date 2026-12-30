import { useSyncExternalStore } from 'react';
import { locationService } from '@grafana/runtime';

const subscribe = (changed: () => void) => {
  const sub = locationService.getLocationObservable().subscribe(changed);
  return () => sub.unsubscribe();
};

// Usa a navegacao do proprio Grafana: o plugin nao depende da versao do react-router do host.
export const useLocation = () => useSyncExternalStore(subscribe, () => locationService.getLocation());
