import React from 'react';
import { AsyncResult } from '../types';

/**
 * Run an operation on mount and whenever it changes.
 *
 * @param operation memoized with React.useCallback
 * @param trigger runs the operation again when it changes, for a value the operation itself
 *   does not use
 * @returns `value` and `error` of the latest finished run, and a function to run it again.
 *   Both are undefined until the first run has finished.
 */
export function useAsyncResult<T>(operation: () => AsyncResult<T>, trigger?: unknown) {
  const [state, setState] = React.useState<{ value?: T; error?: string }>({});
  const [run, setRun] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    operation().then(result => {
      if (!cancelled) setState(result.ok ? { value: result.value } : { error: result.error });
    });
    return () => {
      cancelled = true;
    };
  }, [operation, trigger, run]);

  const reload = React.useCallback(() => setRun(previous => previous + 1), []);
  return { ...state, reload };
}
