import { DependencyList, useCallback, useEffect, useState } from 'react';
import { errorMessage } from '../api';

// Carrega fn quando deps mudam ou reload e chamado; ignora respostas antigas.
export function useLoad<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<{ loading: boolean; value?: T; error?: string }>({ loading: true });
  useEffect(() => {
    let live = true;
    fn().then(
      (value) => live && setState({ loading: false, value }),
      (e) => live && setState({ loading: false, error: errorMessage(e) })
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    setTick((t) => t + 1);
  }, []);
  return { ...state, reload };
}
